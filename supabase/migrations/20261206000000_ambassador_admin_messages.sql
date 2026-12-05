-- Ambassador administration (onboarding, payouts, flags, adjustments, audit), onboarding messages and shared materials.

alter table public.marketing_ambassadors
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists under_review boolean not null default false,
  add column if not exists status_reason text,
  add column if not exists paused_from text;

alter table public.marketing_ambassador_commissions
  add column if not exists flagged boolean not null default false,
  add column if not exists flag_reason text;
alter table public.marketing_ambassador_commissions drop constraint if exists marketing_ambassador_commissions_commission_type_check;
alter table public.marketing_ambassador_commissions add constraint marketing_ambassador_commissions_commission_type_check
  check (commission_type in ('pro_recurring','payg_credit','adjustment'));
-- Only an adjustment may be negative.
alter table public.marketing_ambassador_commissions drop constraint if exists marketing_ambassador_commissions_check1;
alter table public.marketing_ambassador_commissions drop constraint if exists marketing_ambassador_commissions_amounts_check;
alter table public.marketing_ambassador_commissions add constraint marketing_ambassador_commissions_amounts_check
  check (qualifying_revenue >= 0 and (commission_type = 'adjustment' or commission_amount >= 0));

create table if not exists public.ambassador_payouts (
  id uuid primary key default gen_random_uuid(),
  ambassador_id uuid not null references public.marketing_ambassadors(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  reference text not null check (char_length(reference) between 2 and 80),
  commission_count integer not null,
  below_minimum boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (ambassador_id, reference)
);
create table if not exists public.ambassador_audit_log (
  id bigint generated always as identity primary key,
  ambassador_id uuid,
  actor uuid,
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ambassador_audit_log_amb_idx on public.ambassador_audit_log(ambassador_id, id desc);
create table if not exists public.ambassador_messages (
  id uuid primary key default gen_random_uuid(),
  ambassador_id uuid not null references public.marketing_ambassadors(id) on delete cascade,
  event text not null,
  dedupe_key text not null unique,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  email_status text not null default 'pending' check (email_status in ('pending','sent','failed','skipped')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  last_error text
);
create index if not exists ambassador_messages_due_idx on public.ambassador_messages(next_attempt_at) where email_status in ('pending','failed');

alter table public.ambassador_payouts enable row level security;
alter table public.ambassador_audit_log enable row level security;
alter table public.ambassador_messages enable row level security;
revoke all on public.ambassador_payouts, public.ambassador_audit_log, public.ambassador_messages from anon, authenticated;
grant select on public.ambassador_payouts, public.ambassador_audit_log, public.ambassador_messages to authenticated;
grant select, insert, update, delete on public.ambassador_payouts, public.ambassador_messages to service_role;
grant select on public.ambassador_audit_log to service_role;
do $$ declare t text; begin
  foreach t in array array['ambassador_payouts','ambassador_audit_log','ambassador_messages'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_admin())', t || '_admin_read', t);
  end loop;
end $$;

-- Every change to ambassadors, commissions and payouts is written to the audit log.
create or replace function public.ambassador_audit()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old jsonb := '{}'; v_new jsonb := '{}'; v_row jsonb; v_changes jsonb;
begin
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  v_row := case when tg_op = 'DELETE' then v_old else v_new end;
  select coalesce(jsonb_object_agg(k, jsonb_build_array(v_old -> k, v_new -> k)), '{}') into v_changes
  from jsonb_object_keys(v_row) k
  where k not in ('updated_at','created_at','notes','email','referred_user_id') and (v_old -> k) is distinct from (v_new -> k);
  if tg_op = 'UPDATE' and v_changes = '{}'::jsonb then return null; end if;
  insert into public.ambassador_audit_log (ambassador_id, actor, action, detail)
  values (coalesce((v_row ->> 'ambassador_id')::uuid, (v_row ->> 'id')::uuid), auth.uid(),
    tg_table_name || ':' || lower(tg_op), jsonb_build_object('record', v_row ->> 'id', 'changes', v_changes));
  return null;
end $$;
revoke all on function public.ambassador_audit() from public, anon, authenticated;
drop trigger if exists ambassador_audit on public.marketing_ambassadors;
create trigger ambassador_audit after insert or update or delete on public.marketing_ambassadors for each row execute function public.ambassador_audit();
drop trigger if exists ambassador_audit on public.marketing_ambassador_commissions;
create trigger ambassador_audit after insert or update or delete on public.marketing_ambassador_commissions for each row execute function public.ambassador_audit();
drop trigger if exists ambassador_audit on public.ambassador_payouts;
create trigger ambassador_audit after insert or update or delete on public.ambassador_payouts for each row execute function public.ambassador_audit();

-- Flagged commissions are held, and automatic or paid rows are never deleted.
create or replace function public.guard_ambassador_commission_hold()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'paid' or old.source <> 'manual' then
      raise exception 'Paid and automatic commissions cannot be deleted. Reverse them instead.';
    end if;
    return old;
  end if;
  if new.flagged and coalesce(trim(new.flag_reason), '') = '' then raise exception 'Give a reason to flag a commission.'; end if;
  if tg_op = 'UPDATE' and new.flagged and new.status in ('approved','paid') and new.status is distinct from old.status then
    raise exception 'Clear the flag before approving or paying this commission.';
  end if;
  -- Flagging an approved commission withdraws the approval, so it is reviewed again.
  if tg_op = 'UPDATE' and new.flagged and not old.flagged and new.status = 'approved' then new.status := 'pending'; end if;
  if tg_op = 'UPDATE' and old.status = 'paid' then
    if new.status not in ('paid','reversed') then raise exception 'A paid commission can only be reversed.'; end if;
    if (new.ambassador_id, new.qualifying_revenue, new.commission_rate, new.commission_amount)
       is distinct from (old.ambassador_id, old.qualifying_revenue, old.commission_rate, old.commission_amount) then
      raise exception 'A paid commission cannot be edited. Record an adjustment.';
    end if;
  end if;
  if tg_op = 'INSERT' and new.status <> 'pending' then raise exception 'New commissions start as pending.'; end if;
  return new;
end $$;
revoke all on function public.guard_ambassador_commission_hold() from public, anon, authenticated;
drop trigger if exists guard_ambassador_commission_hold on public.marketing_ambassador_commissions;
create trigger guard_ambassador_commission_hold before insert or update or delete on public.marketing_ambassador_commissions
  for each row execute function public.guard_ambassador_commission_hold();

-- Approve a prospect or reinstate a suspended ambassador, creating any missing codes. Existing values are kept.
create or replace function public.admin_set_ambassador_state(p_id uuid, p_action text, p_reason text default null)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.marketing_ambassadors%rowtype; v_stem text;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  select * into v from public.marketing_ambassadors where id = p_id for update;
  if not found then return 'not_found'; end if;
  if p_action = 'approve' then
    if v.status not in ('prospect','declined') then return 'not_applicable'; end if;
    v_stem := coalesce(nullif(left(upper(regexp_replace(v.full_name, '[^a-zA-Z]', '', 'g')), 12), ''), 'PUNTR');
    update public.marketing_ambassadors set status = 'invited', status_reason = null,
      referral_code = coalesce(referral_code, v_stem || upper(substr(md5(gen_random_uuid()::text), 1, 4))),
      discount_code = coalesce(discount_code, left(v_stem, 6) || '25' || upper(substr(md5(gen_random_uuid()::text), 1, 3)))
    where id = p_id;
  elsif p_action = 'suspend' then
    if v.status not in ('invited','trial','active') then return 'not_applicable'; end if;
    if coalesce(trim(p_reason), '') = '' then return 'reason_required'; end if;
    update public.marketing_ambassadors set status = 'paused', paused_from = v.status, status_reason = trim(p_reason) where id = p_id;
  elsif p_action = 'reinstate' then
    if v.status <> 'paused' then return 'not_applicable'; end if;
    update public.marketing_ambassadors set status = coalesce(v.paused_from, 'invited'), paused_from = null, status_reason = null where id = p_id;
  elsif p_action = 'review_on' then
    if coalesce(trim(p_reason), '') = '' then return 'reason_required'; end if;
    update public.marketing_ambassadors set under_review = true, status_reason = trim(p_reason) where id = p_id;
  elsif p_action = 'review_off' then
    update public.marketing_ambassadors set under_review = false, status_reason = null where id = p_id;
  elsif p_action = 'complete_onboarding' then
    if v.user_id is null or v.referral_code is null or v.discount_code is null or v.trial_started_at is null
       or v.status not in ('invited','trial','active') then return 'steps_missing'; end if;
    update public.marketing_ambassadors set onboarding_completed_at = coalesce(onboarding_completed_at, now()) where id = p_id;
  else return 'unknown_action';
  end if;
  return 'ok';
end $$;

create or replace function public.admin_link_ambassador(p_id uuid, p_username text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  select id into v_user from public.profiles where lower(username::text) = lower(trim(leading '@' from trim(p_username)));
  if v_user is null then return 'member_not_found'; end if;
  if exists (select 1 from public.marketing_ambassadors where user_id = v_user and id <> p_id) then return 'already_linked'; end if;
  perform 1 from public.marketing_ambassadors where id = p_id for update;
  if not found then return 'not_found'; end if;
  if exists (select 1 from public.marketing_ambassadors where id = p_id and (is_demo or user_id is not null)) then return 'not_applicable'; end if;
  update public.marketing_ambassadors set user_id = v_user where id = p_id;
  return case when found then 'ok' else 'not_found' end;
end $$;

create or replace function public.admin_add_ambassador_adjustment(p_id uuid, p_amount numeric, p_reason text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_day date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  if p_amount is null or round(p_amount, 2) = 0 or abs(p_amount) > 100000 then return 'invalid_amount'; end if;
  if coalesce(trim(p_reason), '') = '' then return 'reason_required'; end if;
  if not exists (select 1 from public.marketing_ambassadors where id = p_id) then return 'not_found'; end if;
  insert into public.marketing_ambassador_commissions (ambassador_id, commission_type, period_start, period_end,
    qualifying_revenue, commission_rate, commission_amount, currency, status, source, notes, created_by)
  values (p_id, 'adjustment', v_day, v_day, 0, 0, round(p_amount, 2), 'ZAR', 'pending', 'manual', trim(p_reason), auth.uid());
  return 'ok';
end $$;

-- Marks every approved, unflagged commission as paid under one reference. Money itself is paid outside Puntr.
create or replace function public.admin_record_ambassador_payout(p_id uuid, p_reference text, p_allow_below boolean default false)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.marketing_ambassadors%rowtype; v_total numeric(12,2); v_count integer; v_ids uuid[];
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  if coalesce(char_length(trim(p_reference)), 0) not between 2 and 80 then return 'reference_required'; end if;
  select * into v from public.marketing_ambassadors where id = p_id for update;
  if not found then return 'not_found'; end if;
  if v.is_demo then return 'demo'; end if;
  if exists (select 1 from public.ambassador_payouts where ambassador_id = p_id and reference = trim(p_reference)) then return 'duplicate_reference'; end if;
  select array_agg(id), coalesce(sum(commission_amount), 0), count(*) into v_ids, v_total, v_count from (
    select id, commission_amount from public.marketing_ambassador_commissions
    where ambassador_id = p_id and status = 'approved' and not flagged for update) q;
  if v_count = 0 or v_total <= 0 then return 'nothing_to_pay'; end if;
  if v_total < coalesce(v.payout_threshold_zar, 0) and not p_allow_below then return 'below_minimum'; end if;
  update public.marketing_ambassador_commissions set status = 'paid', payout_reference = trim(p_reference) where id = any(v_ids);
  insert into public.ambassador_payouts (ambassador_id, amount, reference, commission_count, below_minimum, created_by)
  values (p_id, v_total, trim(p_reference), v_count, v_total < coalesce(v.payout_threshold_zar, 0), auth.uid());
  return 'ok';
end $$;

insert into public.app_settings (key, value) values ('ambassador_payout_schedule', ''), ('ambassador_emails_enabled', 'false')
on conflict (key) do nothing;

create or replace function public.admin_set_ambassador_programme(p_days integer, p_schedule text, p_emails boolean)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  if p_days is null or p_days not between 1 and 365 then return 'invalid_days'; end if;
  if char_length(coalesce(p_schedule, '')) > 200 then return 'schedule_too_long'; end if;
  update public.app_settings set value = p_days::text where key = 'ambassador_attribution_days';
  update public.app_settings set value = trim(coalesce(p_schedule, '')) where key = 'ambassador_payout_schedule';
  update public.app_settings set value = coalesce(p_emails, false)::text where key = 'ambassador_emails_enabled';
  insert into public.ambassador_audit_log (actor, action, detail)
  values (auth.uid(), 'programme:update', jsonb_build_object('days', p_days, 'schedule', p_schedule, 'emails', p_emails));
  return 'ok';
end $$;
create or replace function public.admin_ambassador_programme()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  return (select jsonb_object_agg(key, value) from public.app_settings
    where key in ('ambassador_attribution_days','ambassador_payout_schedule','ambassador_emails_enabled'));
end $$;

-- Messages: one row per event (never twice), plus a bell notification for a linked ambassador.
create or replace function public.ambassador_enqueue(p_id uuid, p_event text, p_key text, p_data jsonb default '{}')
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.marketing_ambassadors%rowtype; v_msg uuid; v_title text; v_text text;
begin
  select * into v from public.marketing_ambassadors where id = p_id;
  if not found or v.is_demo or v.status not in ('invited','trial','active') then return false; end if;
  insert into public.ambassador_messages (ambassador_id, event, dedupe_key, data)
  values (p_id, p_event, p_key, coalesce(p_data, '{}')) on conflict (dedupe_key) do nothing returning id into v_msg;
  if v_msg is null then return false; end if;
  select t, m into v_title, v_text from (values
    ('welcome', 'Welcome to the Puntr ambassador programme', 'Your dashboard, referral link, discount code and documents are ready.'),
    ('referral_registered', 'New referral registered', 'A new member joined through your referral.'),
    ('first_pro', 'First Pro conversion', 'A member you referred made a first Puntr Pro payment.'),
    ('first_commission', 'First commission recorded', 'Your first commission is recorded and pending review.'),
    ('commission_approved', 'Commission approved', 'A commission was approved. See your earnings.'),
    ('payout', 'Payout recorded', 'A payout was recorded. See your earnings for the reference.'),
    ('weekly_summary', 'Your weekly summary', 'Your figures for last week are on your dashboard.'),
    ('trial_expiring', 'Your trial ends soon', 'Check your dashboard for your trial end date.'),
    ('milestone', 'Target reached', 'You reached one of your programme targets.')) e(k, t, m)
  where e.k = p_event;
  if v.user_id is not null and v_title is not null then
    insert into public.notifications (recipient_id, title, message, category, target_url)
    values (v.user_id, v_title, v_text, 'service', '/partners/dashboard');
  end if;
  return true;
end $$;

create or replace function public.ambassador_message_events()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- A message problem must never block a payment, a sign-up or an admin action.
  begin
    if tg_table_name = 'marketing_ambassadors' then
      if new.status = 'invited' and (tg_op = 'INSERT' or old.status in ('prospect','declined')) then
        perform public.ambassador_enqueue(new.id, 'welcome', 'welcome:' || new.id);
      end if;
    elsif tg_table_name = 'ambassador_referrals' then
      perform public.ambassador_enqueue(new.ambassador_id, 'referral_registered', 'referral:' || new.referred_user_id);
    elsif tg_table_name = 'ambassador_payouts' then
      perform public.ambassador_enqueue(new.ambassador_id, 'payout', 'payout:' || new.id,
        jsonb_build_object('amount', new.amount, 'reference', new.reference));
    elsif tg_op = 'INSERT' then
      if new.source <> 'manual' then
        perform public.ambassador_enqueue(new.ambassador_id, 'first_commission', 'first_commission:' || new.ambassador_id,
          jsonb_build_object('amount', new.commission_amount));
        if new.source = 'pro_payment' then
          perform public.ambassador_enqueue(new.ambassador_id, 'first_pro', 'first_pro:' || new.ambassador_id);
        end if;
      end if;
    elsif new.status = 'approved' and old.status is distinct from 'approved' then
      perform public.ambassador_enqueue(new.ambassador_id, 'commission_approved', 'approved:' || new.id,
        jsonb_build_object('amount', new.commission_amount));
    end if;
  exception when others then raise warning 'ambassador message failed: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists ambassador_messages_event on public.marketing_ambassadors;
create trigger ambassador_messages_event after insert or update of status on public.marketing_ambassadors for each row execute function public.ambassador_message_events();
drop trigger if exists ambassador_messages_event on public.ambassador_referrals;
create trigger ambassador_messages_event after insert on public.ambassador_referrals for each row execute function public.ambassador_message_events();
drop trigger if exists ambassador_messages_event on public.ambassador_payouts;
create trigger ambassador_messages_event after insert on public.ambassador_payouts for each row execute function public.ambassador_message_events();
drop trigger if exists ambassador_messages_event on public.marketing_ambassador_commissions;
create trigger ambassador_messages_event after insert or update of status on public.marketing_ambassador_commissions for each row execute function public.ambassador_message_events();

create or replace function public.admin_send_ambassador_welcome(p_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  return case when public.ambassador_enqueue(p_id, 'welcome', 'welcome:' || p_id) then 'queued' else 'already_queued_or_not_eligible' end;
end $$;
create or replace function public.admin_retry_ambassador_message(p_message uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  update public.ambassador_messages set email_status = 'pending', attempts = 0, next_attempt_at = now(), claimed_at = null
  where id = p_message and email_status in ('failed','skipped');
  return case when found then 'ok' else 'not_applicable' end;
end $$;

-- Weekly summary (Mondays), trial ending within seven days and monthly targets reached.
create or replace function public.ambassador_scheduled_messages()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.marketing_ambassadors%rowtype; v_now timestamp := now() at time zone 'Africa/Johannesburg';
  v_month timestamptz := date_trunc('month', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
  v_q integer; v_p integer;
begin
  for v in select * from public.marketing_ambassadors where status in ('invited','trial','active') and not is_demo loop
    if extract(isodow from v_now) = 1 and v.trial_started_at <= v_now::date - 7 then
      perform public.ambassador_enqueue(v.id, 'weekly_summary', 'weekly:' || v.id || ':' || to_char(v_now, 'IYYY-IW'));
    end if;
    if v.trial_ends_at between v_now::date and v_now::date + 7 then
      perform public.ambassador_enqueue(v.id, 'trial_expiring', 'trial:' || v.id || ':' || v.trial_ends_at,
        jsonb_build_object('ends', v.trial_ends_at));
    end if;
    select count(*) into v_q from public.ambassador_referrals r where r.ambassador_id = v.id and r.registered_at >= v_month
      and exists (select 1 from public.predictions p where p.user_id = r.referred_user_id);
    select count(distinct referred_user_id) into v_p from public.marketing_ambassador_commissions
      where ambassador_id = v.id and commission_type = 'pro_recurring' and status not in ('reversed','rejected') and created_at >= v_month;
    if v_q >= coalesce((v.goals ->> 'qualified_registrations')::integer, 20) then
      perform public.ambassador_enqueue(v.id, 'milestone', 'milestone:q:' || v.id || ':' || to_char(v_now, 'YYYY-MM'),
        jsonb_build_object('target', 'qualified registrations'));
    end if;
    if v_p >= coalesce((v.goals ->> 'pro_conversions')::integer, 5) then
      perform public.ambassador_enqueue(v.id, 'milestone', 'milestone:p:' || v.id || ':' || to_char(v_now, 'YYYY-MM'),
        jsonb_build_object('target', 'Puntr Pro conversions'));
    end if;
  end loop;
end $$;

-- Emails due now. While emails are switched off nothing is claimed; stale events are skipped, not sent late.
create or replace function public.ambassador_claim_messages(p_limit integer default 10)
returns table (id uuid, event text, data jsonb, dedupe_key text, attempts integer, name text, email text,
  referral_code text, discount_code text, trial_start date, trial_end date)
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if coalesce((select value from public.app_settings where key = 'ambassador_emails_enabled'), 'false') <> 'true' then return; end if;
  update public.ambassador_messages m set email_status = 'skipped', last_error = 'too_old'
  where m.email_status in ('pending','failed') and m.event <> 'welcome' and m.created_at < now() - interval '7 days';
  return query
  with due as (
    select m.id from public.ambassador_messages m join public.marketing_ambassadors a on a.id = m.ambassador_id
    where m.email_status in ('pending','failed') and m.attempts < 5 and m.next_attempt_at <= now()
      and (m.claimed_at is null or m.claimed_at < now() - interval '10 minutes')
      and a.status in ('invited','trial','active') and not a.is_demo
    order by m.created_at limit least(greatest(p_limit, 1), 50) for update of m skip locked
  ), claimed as (
    update public.ambassador_messages m set claimed_at = now(), attempts = m.attempts + 1
    from due where m.id = due.id returning m.*
  )
  select c.id, c.event, c.data, c.dedupe_key, c.attempts, a.full_name,
    coalesce(nullif(a.email, ''), u.email::text), a.referral_code, a.discount_code, a.trial_started_at::date, a.trial_ends_at::date
  from claimed c join public.marketing_ambassadors a on a.id = c.ambassador_id
  left join auth.users u on u.id = a.user_id;
end $$;

revoke all on function public.admin_set_ambassador_state(uuid, text, text), public.admin_link_ambassador(uuid, text),
  public.admin_add_ambassador_adjustment(uuid, numeric, text), public.admin_record_ambassador_payout(uuid, text, boolean),
  public.admin_set_ambassador_programme(integer, text, boolean), public.admin_ambassador_programme(),
  public.admin_send_ambassador_welcome(uuid), public.admin_retry_ambassador_message(uuid),
  public.ambassador_enqueue(uuid, text, text, jsonb), public.ambassador_message_events(),
  public.ambassador_scheduled_messages(), public.ambassador_claim_messages(integer)
  from public, anon, authenticated;
grant execute on function public.admin_set_ambassador_state(uuid, text, text), public.admin_link_ambassador(uuid, text),
  public.admin_add_ambassador_adjustment(uuid, numeric, text), public.admin_record_ambassador_payout(uuid, text, boolean),
  public.admin_set_ambassador_programme(integer, text, boolean), public.admin_ambassador_programme(),
  public.admin_send_ambassador_welcome(uuid), public.admin_retry_ambassador_message(uuid) to authenticated;
grant execute on function public.ambassador_scheduled_messages(), public.ambassador_claim_messages(integer) to service_role;

-- Payout schedule and payout history on the dashboard.
create or replace function public.ambassador_dashboard_extra(p_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'payoutSchedule', (select nullif(value, '') from public.app_settings where key = 'ambassador_payout_schedule'),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('amount', amount, 'reference', reference, 'createdAt', created_at) order by created_at desc)
      from public.ambassador_payouts where ambassador_id = p_id), '[]'::jsonb))
$$;
revoke all on function public.ambassador_dashboard_extra(uuid) from public, anon, authenticated;
create or replace function public.my_ambassador_dashboard(p_from date default null, p_to date default null)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select public.ambassador_dashboard_data(a.id, p_from, p_to) || public.ambassador_dashboard_extra(a.id)
  from public.marketing_ambassadors a where a.user_id = auth.uid() and a.status in ('invited','trial','active','completed')
$$;
create or replace function public.admin_ambassador_preview(p_ambassador uuid default null, p_from date default null, p_to date default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  v_id := coalesce(p_ambassador, (select id from public.marketing_ambassadors where is_demo order by created_at limit 1));
  return public.ambassador_dashboard_data(v_id, p_from, p_to) || public.ambassador_dashboard_extra(v_id);
end $$;

-- Campaign materials an administrator shares with ambassadors, kept in the private marketing bucket.
alter table public.marketing_assets add column if not exists ambassador_visible boolean not null default false;
create or replace function public.is_ambassador()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.marketing_ambassadors where user_id = auth.uid() and status in ('invited','trial','active','completed'))
$$;
create or replace function public.ambassador_materials()
returns table (id uuid, name text, asset_type text, usage_instructions text, storage_path text, external_url text, mime_type text, file_size bigint, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select id, name, asset_type, usage_instructions, storage_path, external_url, mime_type, file_size::bigint, created_at
  from public.marketing_assets where ambassador_visible and (public.is_ambassador() or public.is_admin()) order by created_at desc
$$;
create or replace function public.ambassador_can_read_asset(p_path text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.is_ambassador() and exists (select 1 from public.marketing_assets where ambassador_visible and storage_path = p_path)
$$;
revoke all on function public.is_ambassador(), public.ambassador_materials(), public.ambassador_can_read_asset(text) from public, anon, authenticated;
grant execute on function public.is_ambassador(), public.ambassador_materials(), public.ambassador_can_read_asset(text) to authenticated;
drop policy if exists puntr_marketing_ambassador_read on storage.objects;
create policy puntr_marketing_ambassador_read on storage.objects for select to authenticated
  using (bucket_id = 'puntr-marketing' and public.ambassador_can_read_asset(name));

insert into public.email_templates (key, provider) values ('ambassador_update', 'brevo') on conflict (key) do nothing;
select cron.schedule('ambassador-messages', '*/15 5-17 * * *', $$select public.invoke_cron('/api/cron/ambassador-messages')$$);
