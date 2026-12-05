-- Betslip Builder (release 14 December 2026): 4 Pay-As-You-Go credits an analysis, or Puntr Pro (2 a day, 30 a month).
insert into public.credit_prices (feature, title, credits, active)
values ('betslip_analysis', 'PUNT AI slip analysis', 4, true)
on conflict (feature) do update set title = excluded.title, credits = excluded.credits, active = true;

create table if not exists public.slip_analyses (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  slip_key text not null check (char_length(slip_key) <= 800),
  result jsonb,
  plan text not null check (plan in ('pro', 'payg', 'admin')),
  created_at timestamptz not null default now()
);
create index if not exists slip_analyses_user_idx on public.slip_analyses (user_id, created_at desc);
create index if not exists slip_analyses_key_idx on public.slip_analyses (slip_key, created_at desc);
alter table public.slip_analyses enable row level security;
drop policy if exists "slip_analyses own read" on public.slip_analyses;
create policy "slip_analyses own read" on public.slip_analyses for select to authenticated using (user_id = auth.uid());
revoke all on public.slip_analyses from anon, authenticated;
grant select on public.slip_analyses to authenticated;

create or replace function public.claim_slip_analysis(
  p_user uuid, p_key text, p_admin boolean, p_per_minute integer, p_attempts_per_day integer,
  p_payg_per_day integer, p_pro_per_day integer, p_pro_per_month integer, p_cache_minutes integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_profile public.profiles; v_plan text; v_price integer; v_own jsonb; v_shared jsonb; v_id bigint;
  v_minute integer; v_attempts integer; v_day integer; v_month integer;
  v_since timestamptz := now() - make_interval(mins => p_cache_minutes);
begin
  perform pg_advisory_xact_lock(hashtext('slip_analysis:' || p_user::text));
  select result into v_own from public.slip_analyses
   where user_id = p_user and slip_key = p_key and result is not null and created_at > v_since
   order by created_at desc limit 1;
  if v_own is not null then return jsonb_build_object('id', null, 'own', v_own); end if;

  select * into v_profile from public.profiles where id = p_user;
  select credits into v_price from public.credit_prices where feature = 'betslip_analysis' and active;
  if p_admin then v_plan := 'admin';
  elsif public.has_entitlement(p_user, 'pro') or coalesce(v_profile.account_type = 'pro', false) then v_plan := 'pro';
  elsif v_price is not null and public.member_can_transact(v_profile) is null
        and public.credit_balance(p_user) >= v_price then v_plan := 'payg';
  else return jsonb_build_object('id', null, 'reason', 'upgrade_required');
  end if;

  select count(*) filter (where created_at > now() - interval '1 minute'),
         count(*) filter (where created_at > now() - interval '24 hours'),
         count(*) filter (where result is not null and created_at > now() - interval '24 hours'),
         count(*) filter (where result is not null)
    into v_minute, v_attempts, v_day, v_month
    from public.slip_analyses where user_id = p_user and created_at > now() - interval '30 days';
  if v_minute >= p_per_minute then return jsonb_build_object('id', null, 'reason', 'slow_down'); end if;
  if v_plan <> 'admin' then
    if v_attempts >= p_attempts_per_day or (v_plan = 'payg' and v_day >= p_payg_per_day)
       or (v_plan = 'pro' and v_day >= p_pro_per_day) then
      return jsonb_build_object('id', null, 'reason', 'daily_limit');
    end if;
    if v_plan = 'pro' and v_month >= p_pro_per_month then
      return jsonb_build_object('id', null, 'reason', 'monthly_limit');
    end if;
  end if;

  select result into v_shared from public.slip_analyses
   where slip_key = p_key and result is not null and created_at > v_since order by created_at desc limit 1;
  insert into public.slip_analyses (user_id, slip_key, plan) values (p_user, p_key, v_plan) returning id into v_id;
  return jsonb_build_object('id', v_id, 'shared', v_shared);
end $$;

-- Stores a successful analysis and takes Pay-As-You-Go credits in the same transaction. -1: not enough credits.
create or replace function public.complete_slip_analysis(p_user uuid, p_id bigint, p_result jsonb)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_plan text; v_price integer := 0; v_ref text := 'slip-analysis:' || p_id::text;
begin
  select plan into v_plan from public.slip_analyses where id = p_id and user_id = p_user and result is null;
  if v_plan is null then return -1; end if;
  if v_plan = 'payg' then
    perform pg_advisory_xact_lock(hashtext('credits:' || p_user::text));
    select credits into v_price from public.credit_prices where feature = 'betslip_analysis' and active;
    if v_price is null or public.credit_balance(p_user) < v_price then return -1; end if;
    insert into public.credit_ledger (user_id, kind, credits, feature, ref_id, reason)
    values (p_user, 'spend', -v_price, 'betslip_analysis', v_ref, 'PUNT AI slip analysis');
  end if;
  update public.slip_analyses set result = p_result where id = p_id;
  return v_price;
end $$;

revoke all on function public.claim_slip_analysis(uuid, text, boolean, integer, integer, integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.complete_slip_analysis(uuid, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.claim_slip_analysis(uuid, text, boolean, integer, integer, integer, integer, integer, integer) to service_role;
grant execute on function public.complete_slip_analysis(uuid, bigint, jsonb) to service_role;

-- Analyses are kept for 90 days.
select cron.schedule('slip-analyses-retention', '40 1 * * *',
  $$delete from public.slip_analyses where created_at < now() - interval '90 days'$$);

insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-05-betslip-builder', now(), '/terms'),
  ('privacy', '2026-12-05-betslip-builder', now(), '/privacy')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (title, status, category, priority, progress, sort_order, description, completed_at)
select v.title, 'completed', 'Task A: December engagement', 'high', 100, v.sort_order, v.description, now()
from (values
  ('B1 Betslip Builder with PUNT AI slip analysis (built)', -683, 'Drawer builder on /tools; 4 PAYG credits or Pro (2 a day, 30 a month); charged only on success; opens to members 14 December 00:00 SAST (admins can test now). Release pop-up, email and Newsroom article still to be approved.')
) as v(title, sort_order, description)
where not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
