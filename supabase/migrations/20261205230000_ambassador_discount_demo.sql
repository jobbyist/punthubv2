-- 25% off the first Puntr Pro month with an ambassador code (server-side limit), and a demo ambassador for admin testing.

alter table public.marketing_ambassadors
  add column if not exists discount_active boolean not null default true,
  add column if not exists discount_expires_at date,
  add column if not exists is_demo boolean not null default false;
create unique index if not exists marketing_ambassadors_discount_ci_idx
  on public.marketing_ambassadors(upper(discount_code)) where discount_code is not null;

alter table public.pro_subscriptions
  add column if not exists first_amount_cents integer check (first_amount_cents > 0),
  add column if not exists discount_ambassador_id uuid references public.marketing_ambassadors(id) on delete set null;

-- One discounted first month per member. Unpaid rows hold a place for two hours.
create table if not exists public.ambassador_discount_redemptions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  ambassador_id uuid not null references public.marketing_ambassadors(id) on delete restrict,
  subscription_id uuid not null references public.pro_subscriptions(id) on delete cascade,
  code text not null,
  full_cents integer not null,
  paid_cents integer not null,
  reserved_at timestamptz not null default now(),
  redeemed_at timestamptz
);
create index if not exists ambassador_discount_redemptions_amb_idx on public.ambassador_discount_redemptions(ambassador_id);
alter table public.ambassador_discount_redemptions enable row level security;
revoke all on public.ambassador_discount_redemptions from anon, authenticated;
grant select on public.ambassador_discount_redemptions to authenticated;
grant select, insert, update, delete on public.ambassador_discount_redemptions to service_role;
drop policy if exists ambassador_discount_redemptions_admin_read on public.ambassador_discount_redemptions;
create policy ambassador_discount_redemptions_admin_read on public.ambassador_discount_redemptions
  for select to authenticated using (public.is_admin());

-- Called by the server before checkout. The price is worked out here; nothing from the browser sets it.
create or replace function public.reserve_ambassador_discount(p_user uuid, p_sub uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_a public.marketing_ambassadors%rowtype; v_s public.pro_subscriptions%rowtype; v_first integer; v_used integer;
begin
  select * into v_a from public.marketing_ambassadors where upper(discount_code) = upper(trim(p_code)) for update;
  if not found or v_a.status not in ('invited','trial','active') or not v_a.discount_active
     or (v_a.discount_expires_at is not null and v_a.discount_expires_at < (now() at time zone 'Africa/Johannesburg')::date) then
    return jsonb_build_object('status', 'invalid');
  end if;
  if v_a.user_id = p_user or lower(coalesce(v_a.email, '')) = (select lower(email) from auth.users where id = p_user) then
    return jsonb_build_object('status', 'self');
  end if;
  select * into v_s from public.pro_subscriptions where id = p_sub and user_id = p_user;
  if not found then return jsonb_build_object('status', 'invalid'); end if;
  if exists (select 1 from public.pro_payments p join public.pro_subscriptions s on s.id = p.subscription_id where s.user_id = p_user) then
    return jsonb_build_object('status', 'not_first');
  end if;
  select count(*) into v_used from public.ambassador_discount_redemptions
  where ambassador_id = v_a.id and user_id <> p_user and (redeemed_at is not null or reserved_at > now() - interval '2 hours');
  if v_used >= v_a.discount_max_redemptions then return jsonb_build_object('status', 'used_up'); end if;
  v_first := round(v_s.amount_cents * 0.75);
  insert into public.ambassador_discount_redemptions (user_id, ambassador_id, subscription_id, code, full_cents, paid_cents)
  values (p_user, v_a.id, p_sub, upper(v_a.discount_code), v_s.amount_cents, v_first)
  on conflict (user_id) do update set ambassador_id = excluded.ambassador_id, subscription_id = excluded.subscription_id,
    code = excluded.code, full_cents = excluded.full_cents, paid_cents = excluded.paid_cents, reserved_at = now()
  where ambassador_discount_redemptions.redeemed_at is null;
  if not found then return jsonb_build_object('status', 'not_first'); end if;
  update public.pro_subscriptions set first_amount_cents = v_first, discount_ambassador_id = v_a.id where id = p_sub;
  return jsonb_build_object('status', 'ok', 'firstCents', v_first);
end $$;
revoke all on function public.reserve_ambassador_discount(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.reserve_ambassador_discount(uuid, uuid, text) to service_role;

-- As before, except the first payment of a discounted subscription must match the discounted amount.
create or replace function public.grant_pro_payment(
  p_sub uuid, p_pf_payment_id text, p_token text, p_amount_cents integer
) returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_s public.pro_subscriptions%rowtype;
  v_end timestamptz;
  v_first boolean;
begin
  select * into v_s from public.pro_subscriptions where id = p_sub for update;
  if not found then return 'not_found'; end if;
  if exists (select 1 from public.pro_payments where pf_payment_id = p_pf_payment_id) then return 'already_paid'; end if;
  v_first := v_s.first_amount_cents is not null
    and not exists (select 1 from public.pro_payments where subscription_id = p_sub);
  if p_amount_cents <> (case when v_first then v_s.first_amount_cents else v_s.amount_cents end) then
    return 'amount_mismatch';
  end if;

  if v_first then
    -- By member, not subscription: an earlier checkout may be the one paid.
    update public.ambassador_discount_redemptions set redeemed_at = now(), subscription_id = p_sub,
      ambassador_id = coalesce(v_s.discount_ambassador_id, ambassador_id), paid_cents = p_amount_cents
    where user_id = v_s.user_id and redeemed_at is null;
    if found then
      update public.marketing_ambassadors set discount_redemptions = discount_redemptions + 1
      where id = v_s.discount_ambassador_id;
    end if;
    -- The code attributes a member nobody has referred yet. An existing attribution stays locked.
    insert into public.ambassador_referrals (referred_user_id, ambassador_id, source, registered_at)
    select v_s.user_id, v_s.discount_ambassador_id, 'code', p.created_at from public.profiles p
    where p.id = v_s.user_id and v_s.discount_ambassador_id is not null
    on conflict (referred_user_id) do nothing;
  end if;

  insert into public.pro_payments (pf_payment_id, subscription_id, amount_cents)
  values (p_pf_payment_id, p_sub, p_amount_cents);
  v_end := greatest(coalesce(v_s.current_period_end, now()), now()) + interval '1 month';

  if v_s.entitlement_id is not null and exists (select 1 from public.user_entitlements where id = v_s.entitlement_id) then
    update public.user_entitlements set expires_at = v_end + interval '3 days', revoked_at = null
    where id = v_s.entitlement_id;
  else
    insert into public.user_entitlements (user_id, entitlement, note, starts_at, expires_at)
    values (v_s.user_id, 'pro', 'payfast_subscription', now(), v_end + interval '3 days')
    returning id into v_s.entitlement_id;
  end if;

  update public.pro_subscriptions
  set status = case when status = 'cancelled' then 'cancelled' else 'active' end,
      pf_token = coalesce(nullif(p_token, ''), pf_token),
      entitlement_id = v_s.entitlement_id,
      current_period_end = v_end
  where id = p_sub;
  update public.profiles set account_type = 'pro' where id = v_s.user_id and account_type <> 'pro';
  return 'granted';
end;
$$;
revoke all on function public.grant_pro_payment(uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.grant_pro_payment(uuid, text, text, integer) to service_role;

-- Demo commissions show how the figures move, but can never be approved or paid.
create or replace function public.guard_demo_commission()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status in ('approved','paid') and exists (select 1 from public.marketing_ambassadors where id = new.ambassador_id and is_demo) then
    raise exception 'Demo ambassador commissions cannot be approved or paid.';
  end if;
  return new;
end $$;
revoke all on function public.guard_demo_commission() from public, anon, authenticated;
drop trigger if exists guard_demo_commission on public.marketing_ambassador_commissions;
create trigger guard_demo_commission before insert or update on public.marketing_ambassador_commissions
  for each row execute function public.guard_demo_commission();

-- One dashboard calculation, used by the ambassador and by the admin preview.
create or replace function public.ambassador_dashboard_data(p_id uuid, p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_a public.marketing_ambassadors%rowtype;
  v_from timestamptz; v_to timestamptz;
  v_week timestamptz := date_trunc('week', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
  v_month timestamptz := date_trunc('month', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
begin
  select * into v_a from public.marketing_ambassadors where id = p_id;
  if not found then return null; end if;
  v_from := coalesce(p_from, date '2026-01-01')::timestamp at time zone 'Africa/Johannesburg';
  v_to := (coalesce(p_to, (now() at time zone 'Africa/Johannesburg')::date) + 1)::timestamp at time zone 'Africa/Johannesburg';
  return jsonb_build_object(
    'profile', jsonb_build_object('name', v_a.full_name, 'status', v_a.status, 'trialStart', v_a.trial_started_at,
      'trialEnd', v_a.trial_ends_at, 'referralCode', v_a.referral_code, 'discountCode', v_a.discount_code,
      'discountUsed', v_a.discount_redemptions, 'discountMax', v_a.discount_max_redemptions,
      'discountActive', v_a.discount_active, 'discountExpires', v_a.discount_expires_at, 'demo', v_a.is_demo,
      'payoutMinimum', nullif(v_a.payout_threshold_zar, 0),
      'proRate', v_a.recurring_pro_commission, 'paygRate', v_a.payg_commission, 'agreement', v_a.agreement_status),
    'totals', jsonb_build_object(
      'clicks', (select count(*) from public.ambassador_clicks where ambassador_id = v_a.id and created_at >= v_from and created_at < v_to),
      'uniqueClicks', (select count(distinct coalesce(visitor, id::text)) from public.ambassador_clicks where ambassador_id = v_a.id and created_at >= v_from and created_at < v_to),
      'registrations', (select count(*) from public.ambassador_referrals where ambassador_id = v_a.id and registered_at >= v_from and registered_at < v_to),
      'qualified', (select count(*) from public.ambassador_referrals r where ambassador_id = v_a.id and registered_at >= v_from and registered_at < v_to
          and exists (select 1 from public.predictions p where p.user_id = r.referred_user_id)),
      'proPayments', (select count(*) from public.marketing_ambassador_commissions where ambassador_id = v_a.id and source = 'pro_payment' and status not in ('reversed','rejected') and created_at >= v_from and created_at < v_to),
      'proMembers', (select count(distinct referred_user_id) from public.marketing_ambassador_commissions where ambassador_id = v_a.id and commission_type = 'pro_recurring' and status not in ('reversed','rejected') and created_at >= v_from and created_at < v_to),
      'paygPayments', (select count(*) from public.marketing_ambassador_commissions where ambassador_id = v_a.id and commission_type = 'payg_credit' and status not in ('reversed','rejected') and created_at >= v_from and created_at < v_to),
      'pending', (select coalesce(sum(commission_amount),0) from public.marketing_ambassador_commissions where ambassador_id = v_a.id and status = 'pending' and created_at >= v_from and created_at < v_to),
      'approved', (select coalesce(sum(commission_amount),0) from public.marketing_ambassador_commissions where ambassador_id = v_a.id and status = 'approved' and created_at >= v_from and created_at < v_to),
      'paid', (select coalesce(sum(commission_amount),0) from public.marketing_ambassador_commissions where ambassador_id = v_a.id and status = 'paid' and created_at >= v_from and created_at < v_to),
      'reversed', (select coalesce(sum(commission_amount),0) from public.marketing_ambassador_commissions where ambassador_id = v_a.id and status in ('reversed','rejected') and created_at >= v_from and created_at < v_to)),
    'referrals', coalesce((select jsonb_agg(x order by x->>'registeredAt' desc) from (
      select jsonb_build_object('id', upper(left(md5(v_a.id::text || r.referred_user_id::text), 8)), 'registeredAt', r.registered_at,
        'qualified', exists (select 1 from public.predictions p where p.user_id = r.referred_user_id),
        'pro', exists (select 1 from public.marketing_ambassador_commissions c where c.ambassador_id = v_a.id and c.referred_user_id = r.referred_user_id and c.commission_type = 'pro_recurring' and c.status not in ('reversed','rejected'))) as x
      from public.ambassador_referrals r where r.ambassador_id = v_a.id and r.registered_at >= v_from and r.registered_at < v_to
      order by r.registered_at desc limit 200) q), '[]'::jsonb),
    'commissions', coalesce((select jsonb_agg(x order by x->>'createdAt' desc) from (
      select jsonb_build_object('createdAt', created_at, 'type', commission_type, 'revenue', qualifying_revenue, 'rate', commission_rate,
        'amount', commission_amount, 'status', status, 'paidAt', paid_at, 'payoutReference', payout_reference,
        'referral', case when referred_user_id is null then null else upper(left(md5(v_a.id::text || referred_user_id::text), 8)) end) as x
      from public.marketing_ambassador_commissions where ambassador_id = v_a.id and created_at >= v_from and created_at < v_to
      order by created_at desc limit 200) q), '[]'::jsonb),
    'progress', jsonb_build_object('goals', v_a.goals, 'weekStart', v_week, 'monthStart', v_month,
      'contributions', (select count(*) from public.marketing_ambassador_activity where ambassador_id = v_a.id and verified and platform = 'puntr_community' and activity_type <> 'helpful_reply' and activity_date >= (v_week at time zone 'Africa/Johannesburg')::date),
      'replies', (select count(*) from public.marketing_ambassador_activity where ambassador_id = v_a.id and verified and activity_type = 'helpful_reply' and activity_date >= (v_week at time zone 'Africa/Johannesburg')::date),
      'activeDays', (select count(distinct activity_date) from public.marketing_ambassador_activity where ambassador_id = v_a.id and verified and platform = 'puntr_community' and activity_date >= (v_week at time zone 'Africa/Johannesburg')::date),
      'posts', (select count(*) from public.marketing_ambassador_activity where ambassador_id = v_a.id and verified and activity_type in ('social_post','campaign_share') and activity_date >= (v_month at time zone 'Africa/Johannesburg')::date),
      'qualifiedMonth', (select count(*) from public.ambassador_referrals r where ambassador_id = v_a.id and registered_at >= v_month and exists (select 1 from public.predictions p where p.user_id = r.referred_user_id)),
      'proMonth', (select count(distinct referred_user_id) from public.marketing_ambassador_commissions where ambassador_id = v_a.id and commission_type = 'pro_recurring' and status not in ('reversed','rejected') and created_at >= v_month)));
end $$;

revoke all on function public.ambassador_dashboard_data(uuid, date, date) from public, anon, authenticated;

create or replace function public.my_ambassador_dashboard(p_from date default null, p_to date default null)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select public.ambassador_dashboard_data(a.id, p_from, p_to) from public.marketing_ambassadors a
  where a.user_id = auth.uid() and a.status in ('invited','trial','active','completed')
$$;
revoke all on function public.my_ambassador_dashboard(date, date) from public, anon, authenticated;
grant execute on function public.my_ambassador_dashboard(date, date) to authenticated;

-- Administrators only: any ambassador's dashboard, read only. Without an id, the demo ambassador.
create or replace function public.admin_ambassador_preview(p_ambassador uuid default null, p_from date default null, p_to date default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  return public.ambassador_dashboard_data(
    coalesce(p_ambassador, (select id from public.marketing_ambassadors where is_demo order by created_at limit 1)), p_from, p_to);
end $$;
revoke all on function public.admin_ambassador_preview(uuid, date, date) from public, anon, authenticated;
grant execute on function public.admin_ambassador_preview(uuid, date, date) to authenticated;

-- Queen of Boom's discount code, and the demo ambassador (no account, no email; its code starts switched off).
update public.marketing_ambassadors set discount_code = 'BOOM25'
where referral_code = 'QUEENOFBOOM' and discount_code is null;
insert into public.marketing_ambassadors (full_name, status, source, referral_code, discount_code, discount_max_redemptions,
  discount_active, is_demo, trial_started_at, trial_ends_at, notes)
select 'Demo Ambassador', 'invited', 'demo', 'PUNTRDEMO', 'DEMO25', 5, false, true, date '2026-12-05', date '2027-01-03',
  'Testing only. Commissions can never be approved or paid.'
where not exists (select 1 from public.marketing_ambassadors where is_demo);
