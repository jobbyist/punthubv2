-- PUNT AI 1.4.0 (owner approved, 24 Dec 2026): one Pro allowance in credits for every PUNT AI feature, past meetings from
-- outside sources, three free answers after a first pick, an AI budget that grows with sales, and a margin check that a
-- feature must pass before it can be switched on.

-- 1. Settings ---------------------------------------------------------------------------------------------------------
insert into public.app_settings (key, value) values
  ('pro_credits_monthly', '150'),
  ('pro_credits_annual_pass', '50'),
  -- Passes bought before this change keep what they were sold: 600 answers a month at 2 credits each.
  ('pro_credits_annual_pass_before_140', '1200'),
  ('welcome_credits', '6'),
  ('ai_budget_sales_share', '0.30'),
  ('ai_budget_usd_zar', '22'),
  ('ai_margin_floor', '0.60')
on conflict (key) do nothing;
-- Chat and write-ups had their own monthly caps. The credits are the limit now; this one only stops runaway use.
update public.app_settings set value = '100' where key in ('punt_ai_pro_daily_cap', 'punt_ai_free_daily_cap');
update public.app_settings set value = '3100' where key in ('punt_ai_pro_monthly_cap', 'punt_ai_free_monthly_cap');
delete from public.app_settings where key in ('pro_cap_monthly', 'pro_cap_daily', 'pro_cap_annual_pass');

create or replace function private.setting_numeric(p_key text, p_default numeric)
returns numeric language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select value::numeric from public.app_settings where key = p_key and value ~ '^[0-9]+(\.[0-9]+)?$'), p_default);
$$;
revoke all on function private.setting_numeric(text, numeric) from public, anon, authenticated;

-- 2. What each paid feature costs, and the margin check --------------------------------------------------------------
create table if not exists public.ai_feature_costs (
  feature text primary key,
  cost_usd numeric(8, 5) not null check (cost_usd >= 0),
  note text,
  updated_at timestamptz not null default now()
);
alter table public.ai_feature_costs enable row level security;
revoke all on public.ai_feature_costs from anon, authenticated;
comment on table public.ai_feature_costs is 'Provider cost of one use of each paid feature. Not readable by members.';
insert into public.ai_feature_costs (feature, cost_usd, note) values
  ('punt_ai_live', 0.01206, 'About two searches and one written answer'),
  ('punt_ai_writeup', 0.01206, 'First reader only; shared after that'),
  ('past_meetings', 0.01300, 'Up to three searches and one reading; first reader only'),
  ('puntpicks_quick', 0, 'Puntr''s own method'),
  ('puntpicks_deep', 0.02500, 'One research run, shared per match'),
  ('betslip_analysis', 0.01300, 'Search and one written analysis'),
  ('slip_analysis', 0.02225, 'If the backup reader is on a paid plan; free today'),
  ('tipster_deep_stats', 0, 'Puntr''s own figures')
on conflict (feature) do update set cost_usd = excluded.cost_usd, note = excluded.note, updated_at = now();

-- Net rand per credit on the cheapest pack (R120 for 140), after PayFast's 3.2% + R2, VAT on the fee and the payout fee.
create or replace function private.net_rand_per_credit()
returns numeric language sql immutable as $$ select (120 - (120 * 0.032 + 2) * 1.15 - 8.7 * 1.15 / 20) / 140; $$;

create or replace function private.credit_price_pays_for_itself()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cost numeric; v_net numeric;
begin
  if not new.active then return new; end if;
  select cost_usd into v_cost from public.ai_feature_costs where feature = new.feature;
  if v_cost is null then raise exception 'ai_cost_missing: add % to ai_feature_costs first', new.feature; end if;
  v_net := new.credits * private.net_rand_per_credit();
  if v_net - v_cost * private.setting_numeric('ai_budget_usd_zar', 22) < v_net * private.setting_numeric('ai_margin_floor', 0.60) then
    raise exception 'under_margin_floor: % at % credits', new.feature, new.credits;
  end if;
  return new;
end $$;
drop trigger if exists credit_prices_margin on public.credit_prices;
create trigger credit_prices_margin before insert or update on public.credit_prices
  for each row execute function private.credit_price_pays_for_itself();

insert into public.credit_prices (feature, title, credits, active) values ('past_meetings', 'PUNT AI past meetings', 2, true)
on conflict (feature) do update set title = excluded.title, credits = excluded.credits, active = true;

-- 3. The Pro allowance ------------------------------------------------------------------------------------------------
alter table public.pro_usage add column if not exists credits integer not null default 1 check (credits >= 0);
create index if not exists pro_usage_user_time_idx on public.pro_usage (user_id, used_at desc);

create or replace function private.pro_period(p_user uuid, out plan text, out credits integer, out starts_at timestamptz, out ends_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare e public.user_entitlements; v_months integer;
begin
  -- A monthly plan comes before a pass, because it includes more.
  select * into e from public.user_entitlements u
   where u.user_id = p_user and u.entitlement = 'pro' and u.revoked_at is null and u.starts_at <= now()
     and (u.expires_at is null or u.expires_at > now())
   order by (u.note is not distinct from 'annual_pass'), u.starts_at limit 1;
  if found then
    plan := case when e.note = 'annual_pass' then 'annual_pass' else 'pro' end;
    credits := case
      when plan = 'pro' then private.setting_numeric('pro_credits_monthly', 150)
      when e.created_at < timestamptz '2026-12-25 00:00:00+02' then private.setting_numeric('pro_credits_annual_pass_before_140', 1200)
      else private.setting_numeric('pro_credits_annual_pass', 50) end;
    -- Counted from the first day each time, so a plan that starts on the 31st keeps its day.
    v_months := (extract(year from age(now(), e.starts_at)) * 12 + extract(month from age(now(), e.starts_at)))::integer;
    while e.starts_at + make_interval(months => v_months + 1) <= now() loop v_months := v_months + 1; end loop;
    while v_months > 0 and e.starts_at + make_interval(months => v_months) > now() loop v_months := v_months - 1; end loop;
    starts_at := e.starts_at + make_interval(months => v_months);
    ends_at := e.starts_at + make_interval(months => v_months + 1);
  elsif exists (select 1 from public.profiles p where p.id = p_user and p.account_type = 'pro') then
    plan := 'pro';
    credits := private.setting_numeric('pro_credits_monthly', 150);
    starts_at := date_trunc('month', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
    ends_at := (date_trunc('month', now() at time zone 'Africa/Johannesburg') + interval '1 month') at time zone 'Africa/Johannesburg';
  end if;
end $$;
revoke all on function private.pro_period(uuid) from public, anon, authenticated;

create or replace function private.pro_credits_left(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select case when p.plan is null then 0 else greatest(0, p.credits - coalesce((select sum(u.credits) from public.pro_usage u
    where u.user_id = p_user and u.used_at >= p.starts_at), 0))::integer end
  from private.pro_period(p_user) p;
$$;
revoke all on function private.pro_credits_left(uuid) from public, anon, authenticated;

/* What one use would come out of. `plan`: admin (free), pro (allowance), credits (bought or free credits) or none. */
create or replace function public.credit_access(p_user uuid, p_feature text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_profile public.profiles; v_price public.credit_prices; v_period record; v_left integer; v_cost integer; v_balance integer;
begin
  select * into v_profile from public.profiles where id = p_user;
  select * into v_price from public.credit_prices where feature = p_feature and active;
  if v_profile.id is null or v_price.feature is null then return jsonb_build_object('plan', 'none', 'cost', null); end if;
  v_balance := public.credit_balance(p_user);
  if v_profile.role = 'admin' then
    return jsonb_build_object('plan', 'admin', 'cost', 0, 'balance', v_balance, 'pro', true, 'left', null, 'allowance', null, 'resets_at', null);
  end if;
  select * into v_period from private.pro_period(p_user);
  v_left := private.pro_credits_left(p_user);
  v_cost := (public.credit_quote(p_user, p_feature) ->> 'credits')::integer;
  return jsonb_build_object(
    'plan', case when v_period.plan is not null and v_left >= v_price.credits then 'pro'
                 when v_balance >= v_cost then 'credits' else 'none' end,
    'cost', case when v_period.plan is not null and v_left >= v_price.credits then v_price.credits else v_cost end,
    'balance', v_balance, 'pro', v_period.plan is not null, 'left', v_left,
    'allowance', v_period.credits, 'resets_at', v_period.ends_at);
end $$;
revoke all on function public.credit_access(uuid, text) from public, anon, authenticated;
grant execute on function public.credit_access(uuid, text) to service_role;

/* The only place a paid feature takes credits: the Pro allowance first, then the member's own credits. Once per ref. */
create or replace function private.take_credits(p_user uuid, p_feature text, p_ref text, p_admin boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_profile public.profiles; v_price public.credit_prices; v_problem text; v_quote jsonb; v_cost integer;
  v_pro boolean; v_capped boolean := false;
begin
  if p_ref is null or char_length(p_ref) not between 3 and 120 then raise exception 'bad_ref' using errcode = 'P0001'; end if;
  select * into v_price from public.credit_prices where feature = p_feature and active;
  if not found then raise exception 'unknown_feature' using errcode = 'P0001'; end if;
  select * into v_profile from public.profiles where id = p_user;
  v_problem := public.member_can_transact(v_profile);
  if v_problem is not null then raise exception '%', v_problem using errcode = 'P0001'; end if;
  if p_admin then
    return jsonb_build_object('charged', 0, 'balance', public.credit_balance(p_user), 'reason', 'included');
  end if;
  perform pg_advisory_xact_lock(hashtext('credits:' || p_user::text));
  if exists (select 1 from public.pro_usage where user_id = p_user and ref_id = p_ref) then
    return jsonb_build_object('charged', 0, 'balance', public.credit_balance(p_user), 'reason', 'included', 'left', private.pro_credits_left(p_user));
  end if;
  if exists (select 1 from public.credit_ledger where user_id = p_user and kind = 'spend' and ref_id = p_ref) then
    return jsonb_build_object('charged', 0, 'balance', public.credit_balance(p_user), 'reason', 'already_paid');
  end if;
  select plan is not null into v_pro from private.pro_period(p_user);
  if v_pro then
    if private.pro_credits_left(p_user) >= v_price.credits then
      insert into public.pro_usage (user_id, ref_id, feature, credits) values (p_user, p_ref, p_feature, v_price.credits);
      return jsonb_build_object('charged', 0, 'balance', public.credit_balance(p_user), 'reason', 'included', 'left', private.pro_credits_left(p_user));
    end if;
    v_capped := true;
  end if;
  v_quote := public.credit_quote(p_user, p_feature);
  v_cost := (v_quote ->> 'credits')::integer;
  if public.credit_balance(p_user) < v_cost then
    raise exception '%', case when v_capped then 'fair_use_reached' else 'insufficient_credits' end using errcode = 'P0001';
  end if;
  insert into public.credit_ledger (user_id, kind, credits, free_credits, feature, ref_id, reason)
  values (p_user, 'spend', -v_cost, (v_quote ->> 'free')::integer, p_feature, p_ref, v_price.title);
  return jsonb_build_object('charged', v_cost, 'balance', public.credit_balance(p_user),
    'reason', case when v_capped then 'fair_use_charged' else 'charged' end, 'left', 0);
end $$;
revoke all on function private.take_credits(uuid, text, text, boolean) from public, anon, authenticated;

create or replace function public.spend_credits(p_feature text, p_ref text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not public.mvp_open() then raise exception 'not_launched' using errcode = 'P0001'; end if;
  return private.take_credits(auth.uid(), p_feature, p_ref, public.is_admin());
end $$;
drop function if exists private.spend_credits(text, text);

/* The member's own plan page. */
create or replace function public.my_pro_allowance()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v record;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v from private.pro_period(v_uid);
  return jsonb_build_object('plan', v.plan, 'allowance', v.credits, 'left', private.pro_credits_left(v_uid),
    'starts_at', v.starts_at, 'resets_at', v.ends_at, 'balance', public.credit_balance(v_uid),
    'used', coalesce((select jsonb_agg(jsonb_build_object('feature', feature, 'uses', n, 'credits', c) order by c desc, feature)
      from (select feature, count(*)::integer n, sum(credits)::integer c from public.pro_usage
             where user_id = v_uid and used_at >= v.starts_at group by feature) x), '[]'::jsonb));
end $$;
revoke all on function public.my_pro_allowance() from public, anon;
grant execute on function public.my_pro_allowance() to authenticated, service_role;

-- 4. Betslip tools use the same allowance -----------------------------------------------------------------------------
drop function if exists public.charge_slip_ai_read(uuid, bigint);
create or replace function public.claim_slip_analysis(p_user uuid, p_key text, p_admin boolean, p_per_minute integer, p_attempts_per_day integer, p_cache_minutes integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_plan text; v_access jsonb; v_own jsonb; v_shared jsonb; v_id bigint; v_minute integer; v_attempts integer;
  v_since timestamptz := now() - make_interval(mins => p_cache_minutes);
begin
  perform pg_advisory_xact_lock(hashtext('slip_analysis:' || p_user::text));
  select result into v_own from public.slip_analyses
   where user_id = p_user and slip_key = p_key and result is not null and created_at > v_since order by created_at desc limit 1;
  if v_own is not null then return jsonb_build_object('id', null, 'own', v_own); end if;
  if p_admin then v_plan := 'admin';
  else
    v_access := public.credit_access(p_user, 'betslip_analysis');
    v_plan := case v_access ->> 'plan' when 'pro' then 'pro' when 'credits' then 'payg' end;
    if v_plan is null then
      return jsonb_build_object('id', null, 'reason', case when (v_access ->> 'pro')::boolean then 'fair_use_reached' else 'upgrade_required' end);
    end if;
  end if;
  select count(*) filter (where created_at > now() - interval '1 minute'), count(*)
    into v_minute, v_attempts from public.slip_analyses where user_id = p_user and created_at > now() - interval '24 hours';
  if v_minute >= p_per_minute then return jsonb_build_object('id', null, 'reason', 'slow_down'); end if;
  if v_plan <> 'admin' and v_attempts >= p_attempts_per_day then return jsonb_build_object('id', null, 'reason', 'daily_limit'); end if;
  select result into v_shared from public.slip_analyses
   where slip_key = p_key and result is not null and created_at > v_since order by created_at desc limit 1;
  insert into public.slip_analyses (user_id, slip_key, plan) values (p_user, p_key, v_plan) returning id into v_id;
  return jsonb_build_object('id', v_id, 'shared', v_shared);
end $$;
revoke all on function public.claim_slip_analysis(uuid, text, boolean, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_slip_analysis(uuid, text, boolean, integer, integer, integer) to service_role;

create or replace function public.complete_slip_analysis(p_user uuid, p_id bigint, p_result jsonb)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_plan text; v_charged integer := 0;
begin
  select plan into v_plan from public.slip_analyses where id = p_id and user_id = p_user and result is null for update;
  if v_plan is null then return -1; end if;
  if v_plan <> 'admin' then
    begin
      v_charged := (private.take_credits(p_user, 'betslip_analysis', 'slip-analysis:' || p_id::text, false) ->> 'charged')::integer;
    exception when sqlstate 'P0001' then
      delete from public.slip_analyses where id = p_id and user_id = p_user and result is null;
      return -1;
    end;
  end if;
  update public.slip_analyses set result = p_result where id = p_id;
  return v_charged;
end $$;

create or replace function public.charge_slip_ai_read(p_user uuid, p_id bigint)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_admin boolean;
begin
  if not exists (select 1 from public.slip_parses where id = p_id and user_id = p_user and used_ai) then return -1; end if;
  select role = 'admin' into v_admin from public.profiles where id = p_user;
  return (private.take_credits(p_user, 'slip_analysis', 'slip:' || p_id::text, coalesce(v_admin, false)) ->> 'charged')::integer;
exception when sqlstate 'P0001' then return -1;
end $$;
revoke all on function public.charge_slip_ai_read(uuid, bigint) from public, anon, authenticated;
grant execute on function public.charge_slip_ai_read(uuid, bigint) to service_role;

-- 5. Past meetings ----------------------------------------------------------------------------------------------------
create table if not exists public.team_meetings (
  pair_key text primary key,
  team_a text not null,
  team_b text not null,
  meetings jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  researched_at timestamptz not null default now()
);
comment on table public.team_meetings is 'Past meetings found by PUNT AI: two agreeing sources each. Never used to settle a pick.';
create table if not exists public.team_meeting_unlocks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  fixture_id uuid not null references public.fixtures (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, fixture_id)
);
alter table public.team_meetings enable row level security;
alter table public.team_meeting_unlocks enable row level security;
revoke all on public.team_meetings, public.team_meeting_unlocks from anon, authenticated;

create or replace function public.unlock_past_meetings(p_fixture uuid, p_pair text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_receipt jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.fixtures f
      where f.id = p_fixture and p_pair = least(lower(btrim(f.home)), lower(btrim(f.away))) || '|' || greatest(lower(btrim(f.home)), lower(btrim(f.away))))
     or not exists (select 1 from public.team_meetings where pair_key = p_pair and jsonb_array_length(meetings) > 0) then
    raise exception 'not_available' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('meetings:' || v_uid::text));
  if exists (select 1 from public.team_meeting_unlocks where user_id = v_uid and fixture_id = p_fixture) then
    return jsonb_build_object('charged', 0, 'balance', public.credit_balance(v_uid));
  end if;
  v_receipt := public.spend_credits('past_meetings', 'meetings:' || p_fixture::text);
  insert into public.team_meeting_unlocks (user_id, fixture_id) values (v_uid, p_fixture);
  return v_receipt;
end $$;
revoke all on function public.unlock_past_meetings(uuid, text) from public, anon;
grant execute on function public.unlock_past_meetings(uuid, text) to authenticated, service_role;

-- 6. Three free answers after a first pick ----------------------------------------------------------------------------
create unique index if not exists credit_ledger_welcome_once on public.credit_ledger (user_id) where kind = 'grant' and ref_id = 'welcome_credits';
create or replace function private.welcome_credits()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_credits integer := private.setting_numeric('welcome_credits', 6);
begin
  begin
    if v_credits > 0
       and (select count(*) from public.predictions where user_id = new.user_id) = 1
       and exists (select 1 from public.profiles p where p.id = new.user_id and p.role = 'user' and p.is_18_attested
                    and not p.is_banned and not coalesce(p.is_ai_participant, false)) then
      insert into public.credit_ledger (user_id, kind, credits, ref_id, reason)
      values (new.user_id, 'grant', v_credits, 'welcome_credits', 'First pick: 3 free PUNT AI answers')
      on conflict do nothing;
    end if;
  exception when others then
    raise warning 'welcome credits failed: %', sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists z_predictions_welcome_credits on public.predictions;
create trigger z_predictions_welcome_credits after insert on public.predictions
  for each row execute function private.welcome_credits();

-- 7. The AI budget grows with sales -----------------------------------------------------------------------------------
create or replace function private.sales_rand_this_month()
returns numeric language sql stable security definer set search_path = public, pg_temp as $$
  with m as (select date_trunc('month', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg' as s)
  select ((select coalesce(sum(amount_cents), 0) from public.payment_orders, m where status = 'paid' and paid_at >= m.s)
        + (select coalesce(sum(amount_cents), 0) from public.pro_payments, m where paid_at >= m.s)
        + (select coalesce(sum(amount_cents), 0) from public.annual_pass_claims, m where paid_at >= m.s)) / 100.0;
$$;
create or replace function private.member_ai_budget_usd()
returns numeric language sql stable security definer set search_path = public, pg_temp as $$
  select round((select monthly_usd from public.api_budgets where family = 'parallel-aux')
    + private.sales_rand_this_month() * private.setting_numeric('ai_budget_sales_share', 0.30)
      / private.setting_numeric('ai_budget_usd_zar', 22), 2);
$$;
revoke all on function private.sales_rand_this_month(), private.member_ai_budget_usd() from public, anon, authenticated;

do $do$
declare d text; n text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p where p.proname = 'api_budget_claim_context' and p.pronamespace = 'public'::regnamespace;
  n := replace(d, $a$  v_family_backoff_key := v_family || case when v_priority then ':settlement' else ':general' end;$a$,
$b$  -- Free extras have their own pause, so they stop first and never block a paying member.
  v_family_backoff_key := v_family || case when v_priority then ':settlement' when v_feature like 'punt-ai-free:%' then ':free' else ':general' end;
  -- A sale during the month raises this budget, so an earlier pause lifts as soon as there is room again.
  if (v_family = 'parallel-aux' and exists (select 1 from public.api_provider_backoff where scope = 'family'
       and scope_key = v_family_backoff_key and reason_code = 'family_monthly_usd_budget_exhausted' and blocked_until > v_now)
     and public.api_family_spend_usd(v_family) < private.member_ai_budget_usd() * (case when v_feature like 'punt-ai-free:%' then 0.7 else 0.98 end)) then
    delete from public.api_provider_backoff where scope = 'family' and scope_key = v_family_backoff_key
      and reason_code = 'family_monthly_usd_budget_exhausted';
  end if;$b$);
  if n = d then raise exception 'claim: backoff key not found'; end if;
  d := n;
  n := replace(d, $a$        when v_priority or v_family <> 'parallel' then v_budget.monthly_usd$a$,
$b$        when v_family = 'parallel-aux' then private.member_ai_budget_usd() * (case when v_feature like 'punt-ai-free:%' then 0.7 else 1 end)
        when v_priority or v_family <> 'parallel' then v_budget.monthly_usd$b$);
  if n = d then raise exception 'claim: family limit not found'; end if;
  execute n;
end $do$;

-- 8. Admin > AI economics ---------------------------------------------------------------------------------------------
create or replace function public.admin_ai_economics()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_fx numeric := private.setting_numeric('ai_budget_usd_zar', 22); v_net numeric := private.net_rand_per_credit();
  v_start timestamptz := date_trunc('month', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'fx', v_fx, 'floor', private.setting_numeric('ai_margin_floor', 0.60),
    'features', (select jsonb_agg(jsonb_build_object('feature', c.feature, 'title', c.title, 'credits', c.credits,
        'gets', round(c.credits * v_net, 2), 'costs', round(k.cost_usd * v_fx, 2),
        'keeps', round(1 - k.cost_usd * v_fx / (c.credits * v_net), 3),
        'paid_uses', (select count(*) from public.credit_ledger l where l.kind = 'spend' and l.feature = c.feature and l.created_at >= v_start),
        'pro_uses', (select count(*) from public.pro_usage u where u.feature = c.feature and u.used_at >= v_start)) order by c.credits, c.feature)
      from public.credit_prices c join public.ai_feature_costs k using (feature) where c.active),
    'budget', jsonb_build_object('usd', private.member_ai_budget_usd(), 'spent_usd', round(public.api_family_spend_usd('parallel-aux'), 2),
      'base_usd', (select monthly_usd from public.api_budgets where family = 'parallel-aux'),
      'share', private.setting_numeric('ai_budget_sales_share', 0.30), 'sales_rand', private.sales_rand_this_month()),
    'allowance', jsonb_build_object('pro', private.setting_numeric('pro_credits_monthly', 150),
      'annual_pass', private.setting_numeric('pro_credits_annual_pass', 50), 'welcome', private.setting_numeric('welcome_credits', 6)),
    'at_limit', (select count(*) from public.profiles p where p.role = 'user' and not coalesce(p.is_ai_participant, false)
      and (select x.plan from private.pro_period(p.id) x) is not null and private.pro_credits_left(p.id) < 2));
end $$;
revoke all on function public.admin_ai_economics() from public, anon;
grant execute on function public.admin_ai_economics() to authenticated, service_role;
