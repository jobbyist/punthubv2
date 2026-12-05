-- Brand ambassador programme: clicks, locked attribution, commissions from verified payments, own-data dashboard.
-- Separate from member invite PuntPoints. One payment can create at most one commission.

insert into public.app_settings (key, value) values ('ambassador_attribution_days', '30')
on conflict (key) do nothing;

create table if not exists public.ambassador_clicks (
  id uuid primary key default gen_random_uuid(),
  ambassador_id uuid not null references public.marketing_ambassadors(id) on delete cascade,
  visitor text check (char_length(visitor) <= 64),
  landing_path text not null default '/' check (char_length(landing_path) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists ambassador_clicks_amb_idx on public.ambassador_clicks(ambassador_id, created_at desc);

create table if not exists public.ambassador_referrals (
  referred_user_id uuid primary key references public.profiles(id) on delete cascade,
  ambassador_id uuid not null references public.marketing_ambassadors(id) on delete restrict,
  click_id uuid references public.ambassador_clicks(id) on delete set null,
  source text not null check (source in ('link','code')),
  clicked_at timestamptz,
  registered_at timestamptz not null,
  attributed_at timestamptz not null default now()
);
create index if not exists ambassador_referrals_amb_idx on public.ambassador_referrals(ambassador_id, registered_at desc);

alter table public.marketing_ambassador_commissions
  add column if not exists referred_user_id uuid references public.profiles(id) on delete set null,
  add column if not exists source text not null default 'manual',
  add column if not exists transaction_id text,
  add column if not exists status_reason text,
  add column if not exists approved_at timestamptz,
  add column if not exists paid_at timestamptz,
  add column if not exists payout_reference text;
alter table public.marketing_ambassador_commissions drop constraint if exists marketing_ambassador_commissions_status_check;
alter table public.marketing_ambassador_commissions add constraint marketing_ambassador_commissions_status_check
  check (status in ('pending','approved','paid','reversed','rejected'));
create unique index if not exists marketing_ambassador_commissions_txn_idx
  on public.marketing_ambassador_commissions(source, transaction_id) where transaction_id is not null;

create unique index if not exists marketing_ambassadors_user_idx on public.marketing_ambassadors(user_id) where user_id is not null;
create unique index if not exists marketing_ambassadors_code_ci_idx on public.marketing_ambassadors(upper(referral_code)) where referral_code is not null;

alter table public.ambassador_clicks enable row level security;
alter table public.ambassador_referrals enable row level security;
revoke all on public.ambassador_clicks, public.ambassador_referrals from anon, authenticated;
grant select on public.ambassador_clicks, public.ambassador_referrals to authenticated;
grant select, insert, update, delete on public.ambassador_clicks, public.ambassador_referrals to service_role;
drop policy if exists ambassador_clicks_admin_read on public.ambassador_clicks;
create policy ambassador_clicks_admin_read on public.ambassador_clicks for select to authenticated using (public.is_admin());
drop policy if exists ambassador_referrals_admin_read on public.ambassador_referrals;
create policy ambassador_referrals_admin_read on public.ambassador_referrals for select to authenticated using (public.is_admin());

-- A visit through an ambassador link. Returns the click id the browser keeps, or null for an unknown code.
create or replace function public.record_ambassador_click(p_code text, p_visitor text default null, p_path text default '/')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_amb uuid; v_id uuid;
begin
  select id into v_amb from public.marketing_ambassadors
  where upper(referral_code) = upper(trim(p_code)) and status in ('invited','trial','active');
  if v_amb is null then return null; end if;
  if p_visitor is not null then
    select id into v_id from public.ambassador_clicks
    where ambassador_id = v_amb and visitor = left(p_visitor, 64) and created_at > now() - interval '30 minutes' limit 1;
    if v_id is not null then return v_id; end if;
  end if;
  -- Flood guard.
  if (select count(*) from public.ambassador_clicks where ambassador_id = v_amb and created_at > now() - interval '1 hour') >= 1000 then
    return null;
  end if;
  insert into public.ambassador_clicks (ambassador_id, visitor, landing_path)
  values (v_amb, left(p_visitor, 64), left(coalesce(p_path, '/'), 200)) returning id into v_id;
  return v_id;
end $$;

-- Called once by a new member. The first valid attribution is locked; nothing from the browser sets time or rate.
create or replace function public.claim_ambassador_referral(p_click uuid default null, p_code text default null)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_created timestamptz; v_click public.ambassador_clicks%rowtype;
  v_amb public.marketing_ambassadors%rowtype; v_days integer; v_source text;
begin
  if v_uid is null then return 'signed_out'; end if;
  select created_at into v_created from public.profiles where id = v_uid;
  if v_created is null then return 'no_profile'; end if;
  if exists (select 1 from public.ambassador_referrals where referred_user_id = v_uid) then return 'already_attributed'; end if;
  select coalesce(nullif(value, '')::integer, 30) into v_days from public.app_settings where key = 'ambassador_attribution_days';
  v_days := coalesce(v_days, 30);
  if v_created < now() - interval '2 days' then return 'not_new_member'; end if;
  if p_click is not null then
    select * into v_click from public.ambassador_clicks where id = p_click;
    if not found then return 'unknown'; end if;
    if v_click.created_at < v_created - make_interval(days => v_days) then return 'expired'; end if;
    if v_click.created_at > v_created + interval '10 minutes' then return 'not_new_member'; end if;
    select * into v_amb from public.marketing_ambassadors where id = v_click.ambassador_id;
    v_source := 'link';
  else
    select * into v_amb from public.marketing_ambassadors where upper(referral_code) = upper(trim(p_code));
    v_source := 'code';
  end if;
  if v_amb.id is null or v_amb.status not in ('invited','trial','active') then return 'unknown'; end if;
  if v_amb.user_id = v_uid or lower(coalesce(v_amb.email, '')) = (select lower(email) from auth.users where id = v_uid) then
    return 'self_referral';
  end if;
  insert into public.ambassador_referrals (referred_user_id, ambassador_id, click_id, source, clicked_at, registered_at)
  values (v_uid, v_amb.id, v_click.id, v_source, v_click.created_at, v_created)
  on conflict (referred_user_id) do nothing;
  return 'attributed';
end $$;

-- Commission from a verified payment only. Idempotent on (source, transaction).
create or replace function public.accrue_ambassador_commission(p_source text, p_txn text, p_user uuid, p_amount_cents integer, p_at timestamptz)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_amb public.marketing_ambassadors%rowtype; v_rate numeric(5,2); v_day date;
begin
  select a.* into v_amb from public.ambassador_referrals r
  join public.marketing_ambassadors a on a.id = r.ambassador_id
  where r.referred_user_id = p_user and r.attributed_at <= p_at;
  if not found or v_amb.status not in ('invited','trial','active') or v_amb.user_id = p_user then return; end if;
  v_rate := case p_source when 'pro_payment' then v_amb.recurring_pro_commission else v_amb.payg_commission end;
  v_day := (p_at at time zone 'Africa/Johannesburg')::date;
  insert into public.marketing_ambassador_commissions
    (ambassador_id, commission_type, period_start, period_end, qualifying_revenue, commission_rate, commission_amount,
     currency, status, transaction_reference, referred_user_id, source, transaction_id)
  values (v_amb.id, case p_source when 'pro_payment' then 'pro_recurring' else 'payg_credit' end, v_day, v_day,
     p_amount_cents / 100.0, v_rate, round(p_amount_cents * v_rate / 100.0) / 100.0,
     'ZAR', 'pending', p_txn, p_user, p_source, p_txn)
  on conflict (source, transaction_id) where transaction_id is not null do nothing;
end $$;

-- A commission problem must never block a payment: it is logged to the database log instead.
create or replace function public.ambassador_on_pro_payment()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  begin
    perform public.accrue_ambassador_commission('pro_payment', new.pf_payment_id,
      (select user_id from public.pro_subscriptions where id = new.subscription_id), new.amount_cents, new.paid_at);
  exception when others then
    raise warning 'ambassador commission failed for pro payment %: %', new.pf_payment_id, sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists ambassador_commission_pro on public.pro_payments;
create trigger ambassador_commission_pro after insert on public.pro_payments
  for each row execute function public.ambassador_on_pro_payment();

create or replace function public.ambassador_on_payment_order()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  begin
    if new.status = 'paid' and old.status is distinct from 'paid' then
      perform public.accrue_ambassador_commission('payg_order', new.id::text, new.user_id, new.amount_cents, coalesce(new.paid_at, now()));
    elsif old.status = 'paid' and new.status in ('cancelled','failed') then
      update public.marketing_ambassador_commissions set status = 'reversed', status_reason = 'Payment ' || new.status
      where source = 'payg_order' and transaction_id = new.id::text and status in ('pending','approved');
    end if;
  exception when others then
    raise warning 'ambassador commission failed for order %: %', new.id, sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists ambassador_commission_payg on public.payment_orders;
create trigger ambassador_commission_payg after update of status on public.payment_orders
  for each row execute function public.ambassador_on_payment_order();

-- Automatic rows keep their money fields; rejections and reversals need a reason; paid needs approval first.
create or replace function public.guard_ambassador_commission()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if old.transaction_id is not null and old.source <> 'manual' and
     (new.ambassador_id, new.qualifying_revenue, new.commission_rate, new.commission_amount, new.transaction_id, new.source)
     is distinct from (old.ambassador_id, old.qualifying_revenue, old.commission_rate, old.commission_amount, old.transaction_id, old.source) then
    raise exception 'Automatic commissions cannot be edited. Reject or reverse it and record an adjustment.';
  end if;
  if new.status is distinct from old.status then
    if new.status in ('rejected','reversed') and coalesce(trim(new.status_reason), '') = '' then
      raise exception 'Give a reason to reject or reverse a commission.';
    end if;
    if new.status = 'paid' and old.status <> 'approved' then raise exception 'Approve a commission before marking it paid.'; end if;
    if new.status = 'approved' then new.approved_at := now(); end if;
    if new.status = 'paid' then new.paid_at := now(); end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_ambassador_commission on public.marketing_ambassador_commissions;
create trigger guard_ambassador_commission before update on public.marketing_ambassador_commissions
  for each row execute function public.guard_ambassador_commission();

-- The signed-in ambassador's own figures. No names, emails or payment details of referred members.
-- Qualified registration: the referred member has posted at least one pick.
create or replace function public.my_ambassador_dashboard(p_from date default null, p_to date default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_a public.marketing_ambassadors%rowtype;
  v_from timestamptz; v_to timestamptz;
  v_week timestamptz := date_trunc('week', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
  v_month timestamptz := date_trunc('month', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
begin
  select * into v_a from public.marketing_ambassadors where user_id = auth.uid() and status in ('invited','trial','active','completed');
  if not found then return null; end if;
  v_from := coalesce(p_from, date '2026-01-01')::timestamp at time zone 'Africa/Johannesburg';
  v_to := (coalesce(p_to, (now() at time zone 'Africa/Johannesburg')::date) + 1)::timestamp at time zone 'Africa/Johannesburg';
  return jsonb_build_object(
    'profile', jsonb_build_object('name', v_a.full_name, 'status', v_a.status, 'trialStart', v_a.trial_started_at,
      'trialEnd', v_a.trial_ends_at, 'referralCode', v_a.referral_code, 'discountCode', v_a.discount_code,
      'discountUsed', v_a.discount_redemptions, 'discountMax', v_a.discount_max_redemptions,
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

revoke all on function public.record_ambassador_click(text, text, text), public.claim_ambassador_referral(uuid, text),
  public.accrue_ambassador_commission(text, text, uuid, integer, timestamptz), public.my_ambassador_dashboard(date, date),
  public.ambassador_on_pro_payment(), public.ambassador_on_payment_order(), public.guard_ambassador_commission()
  from public, anon, authenticated;
grant execute on function public.record_ambassador_click(text, text, text) to anon, authenticated;
grant execute on function public.claim_ambassador_referral(uuid, text), public.my_ambassador_dashboard(date, date) to authenticated;
