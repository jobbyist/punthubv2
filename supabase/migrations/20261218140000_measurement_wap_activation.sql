-- Campaign Manager 3 (strategy report s4.4, s4.5, s8; 18 Dec 2026): the human-only measurement layer.
-- Weekly Active Predictors (WAP), Activated and Activated-lite, W1/W4 retention, league share, reachability,
-- new/retained/resurrected split, daily per-campaign funnel snapshots and the weekly North Star panel.
-- Every metric excludes AI profiles (profiles.is_ai_participant) and admins (profiles.role = 'admin').
-- Reads only data Puntr already holds. Nothing new is collected from members; no consent gate is bypassed.

create schema if not exists private;

-- ---------------------------------------------------------------- base views (private, owner-only)
create or replace view private.m_humans as
  select p.id as user_id, p.created_at as signed_up_at
    from public.profiles p
   where not p.is_ai_participant and p.role <> 'admin';

-- Picks per human per Mon-Sun SAST week (a pick belongs to the week it was made).
create or replace view private.m_pick_weeks as
  select pr.user_id,
         (date_trunc('week', pr.created_at at time zone 'Africa/Johannesburg'))::date as wk,
         count(*)::int as picks
    from public.predictions pr
    join private.m_humans h on h.user_id = pr.user_id
   group by 1, 2;

-- Leagues with at least 2 active human members. is_private = owned by a human member (not Puntr/admin).
create or replace view private.m_live_leagues as
  select l.id as league_id,
         exists (select 1 from private.m_humans o where o.user_id = l.owner_id) as is_private
    from public.leagues l
   where l.archived_at is null
     and (select count(*) from public.league_members m
            join private.m_humans h on h.user_id = m.user_id
           where m.league_id = l.id and m.left_at is null) >= 2;

-- Latest marketing consent per member (consent_records is the record of truth).
create or replace view private.m_reachable as
  select user_id from public.push_subscriptions where enabled and user_id is not null
  union
  select user_id from (
    select distinct on (user_id, purpose) user_id, purpose, granted
      from public.consent_records
     where user_id is not null and purpose in ('marketing_email','marketing_whatsapp')
     order by user_id, purpose, created_at desc, seq desc) c
   where granted;

-- Last time we have any sign of the member: sign-in, session refresh, consented analytics event, or a pick.
create or replace view private.m_last_active as
  select h.user_id,
         greatest(
           (select u.last_sign_in_at from auth.users u where u.id = h.user_id),
           (select max(s.refreshed_at) at time zone 'UTC' from auth.sessions s where s.user_id = h.user_id),
           (select max(e.created_at) from public.campaign_events e where e.user_id = h.user_id),
           (select max(p.created_at) from public.predictions p where p.user_id = h.user_id)) as last_active_at
    from private.m_humans h;

-- One row per human: Activated (report s4.4) and Activated-lite.
--   picks3  : 3+ picks inside one Mon-Sun SAST week, all made within 7 days of sign-up
--   social  : joined or created a league (2+ human members) or settled a duel against a named human, within 7 days
--   returned: any activity after the first of their picks was settled
-- matured = the 7-day window has fully passed, so the rate is fair.
create or replace view private.m_activation as
  select h.user_id, h.signed_up_at,
         (h.signed_up_at <= now() - interval '7 days') as matured,
         x.picks3, y.social, z.returned,
         (x.picks3 and y.social and z.returned) as activated,
         (x.picks3 and z.returned) as activated_lite
    from private.m_humans h
    cross join lateral (
      select exists (
        select 1 from (
          select count(*) c from public.predictions p
           where p.user_id = h.user_id
             and p.created_at >= h.signed_up_at and p.created_at < h.signed_up_at + interval '7 days'
           group by date_trunc('week', p.created_at at time zone 'Africa/Johannesburg')) w
         where w.c >= 3) as picks3) x
    cross join lateral (
      select (
        exists (select 1 from public.league_members m join private.m_live_leagues ll on ll.league_id = m.league_id
                 where m.user_id = h.user_id and m.joined_at < h.signed_up_at + interval '7 days')
        or exists (select 1 from public.leagues l join private.m_live_leagues ll on ll.league_id = l.id
                    where l.owner_id = h.user_id and l.created_at < h.signed_up_at + interval '7 days')
        or exists (select 1 from public.duels d
                     join private.m_humans o on o.user_id = case when d.challenger = h.user_id then d.opponent else d.challenger end
                    where h.user_id in (d.challenger, d.opponent) and d.status = 'settled'
                      and d.settled_at < h.signed_up_at + interval '7 days')) as social) y
    cross join lateral (
      select coalesce((
        select la.last_active_at > fs.first_settled
          from private.m_last_active la,
               (select min(r.settled_at) first_settled
                  from public.prediction_results r join public.predictions p on p.id = r.prediction_id
                 where p.user_id = h.user_id) fs
         where la.user_id = h.user_id and fs.first_settled is not null), false) as returned) z;

-- One row per human who has picked: first-pick week and W1/W4 (matured = that week is fully over).
--   any = made at least 1 pick that week (the report's wording); wap = made 3+ (a Weekly Active Predictor)
create or replace view private.m_retention as
  with cur as (select (date_trunc('week', now() at time zone 'Africa/Johannesburg'))::date as w),
  f as (select user_id, min(wk) as fp from private.m_pick_weeks group by 1)
  select f.user_id, f.fp,
         (f.fp + 7 < cur.w) as w1_matured,
         exists (select 1 from private.m_pick_weeks q where q.user_id = f.user_id and q.wk = f.fp + 7) as w1_any,
         exists (select 1 from private.m_pick_weeks q where q.user_id = f.user_id and q.wk = f.fp + 7 and q.picks >= 3) as w1_wap,
         (f.fp + 28 < cur.w) as w4_matured,
         exists (select 1 from private.m_pick_weeks q where q.user_id = f.user_id and q.wk = f.fp + 28) as w4_any,
         exists (select 1 from private.m_pick_weeks q where q.user_id = f.user_id and q.wk = f.fp + 28 and q.picks >= 3) as w4_wap
    from f cross join cur;

revoke all on private.m_humans, private.m_pick_weeks, private.m_live_leagues, private.m_reachable,
              private.m_last_active, private.m_activation, private.m_retention from public, anon, authenticated;

-- ---------------------------------------------------------------- the North Star payload
create or replace function private.north_star_payload(p_weeks int default 8) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare
  v_weeks int := greatest(1, least(coalesce(p_weeks, 8), 26));
  v_cur date := (date_trunc('week', now() at time zone 'Africa/Johannesburg'))::date;
  v_weekly jsonb; v_cohorts jsonb; v_act jsonb; v_ret jsonb; v_base jsonb; v_actuals jsonb;
begin
  with wk as (select generate_series(v_cur - (v_weeks - 1) * 7, v_cur, interval '7 days')::date as w),
  wap as (select user_id, wk from private.m_pick_weeks where picks >= 3),
  first_wap as (select user_id, min(wk) as fw from wap group by 1),
  rows_ as (
    select wk.w,
      (select count(*) from wap a where a.wk = wk.w) as wap,
      (select coalesce(sum(q.picks), 0) from private.m_pick_weeks q where q.wk = wk.w and q.picks >= 3) as wap_picks,
      (select count(*) from private.m_pick_weeks q where q.wk = wk.w) as pickers,
      (select count(*) from first_wap f where f.fw = wk.w) as new_n,
      (select count(*) from wap a where a.wk = wk.w
          and exists (select 1 from wap b where b.user_id = a.user_id and b.wk = wk.w - 7)) as retained_n,
      (select count(*) from wap a join first_wap f on f.user_id = a.user_id
        where a.wk = wk.w and f.fw < wk.w
          and not exists (select 1 from wap b where b.user_id = a.user_id and b.wk = wk.w - 7)) as resurrected_n,
      (select count(*) from wap a join first_wap f on f.user_id = a.user_id
        where a.wk = wk.w and f.fw < wk.w - 7
          and not exists (select 1 from wap b where b.user_id = a.user_id and b.wk in (wk.w - 7, wk.w - 14))) as resurrected_2w_n,
      (select count(*) from wap a where a.wk = wk.w and exists (
          select 1 from public.league_members m join private.m_live_leagues ll on ll.league_id = m.league_id
           where m.user_id = a.user_id
             and (m.joined_at at time zone 'Africa/Johannesburg')::date < wk.w + 7
             and (m.left_at is null or (m.left_at at time zone 'Africa/Johannesburg')::date >= wk.w))) as in_league_n,
      (select count(*) from wap a where a.wk = wk.w and exists (
          select 1 from public.league_members m join private.m_live_leagues ll on ll.league_id = m.league_id and ll.is_private
           where m.user_id = a.user_id
             and (m.joined_at at time zone 'Africa/Johannesburg')::date < wk.w + 7
             and (m.left_at is null or (m.left_at at time zone 'Africa/Johannesburg')::date >= wk.w))) as in_private_n,
      (select count(*) from wap a where a.wk = wk.w and exists (select 1 from private.m_reachable r where r.user_id = a.user_id)) as reachable_n
    from wk)
  select coalesce(jsonb_agg(jsonb_build_object(
      'week_start', w, 'complete', (w < v_cur), 'wap', wap, 'pickers', pickers,
      'picks_per_wap', case when wap > 0 then round(wap_picks::numeric / wap, 1) end,
      'new', new_n, 'retained', retained_n, 'resurrected', resurrected_n, 'resurrected_lapsed_2w_plus', resurrected_2w_n,
      'in_league', in_league_n, 'in_private_league', in_private_n, 'reachable', reachable_n) order by w), '[]'::jsonb)
    into v_weekly from rows_;

  select coalesce(jsonb_agg(jsonb_build_object(
      'first_pick_week', fp, 'size', n,
      'w1_matured', w1m, 'w1_any', w1a, 'w1_wap', w1w,
      'w4_matured', w4m, 'w4_any', w4a, 'w4_wap', w4w) order by fp), '[]'::jsonb)
    into v_cohorts
    from (select fp, count(*) n, bool_and(w1_matured) w1m, count(*) filter (where w1_any) w1a, count(*) filter (where w1_wap) w1w,
                 bool_and(w4_matured) w4m, count(*) filter (where w4_any) w4a, count(*) filter (where w4_wap) w4w
            from private.m_retention where fp >= v_cur - 12 * 7 group by fp) c;

  select jsonb_build_object(
      'w1_cohort', count(*) filter (where w1_matured),
      'w1_any', count(*) filter (where w1_matured and w1_any), 'w1_wap', count(*) filter (where w1_matured and w1_wap),
      'w4_cohort', count(*) filter (where w4_matured),
      'w4_any', count(*) filter (where w4_matured and w4_any), 'w4_wap', count(*) filter (where w4_matured and w4_wap))
    into v_ret from private.m_retention;

  select jsonb_build_object(
      'signups', count(*), 'matured', count(*) filter (where matured),
      'activated', count(*) filter (where matured and activated), 'activated_lite', count(*) filter (where matured and activated_lite),
      'picks3', count(*) filter (where matured and picks3), 'social', count(*) filter (where matured and social),
      'immature', count(*) filter (where not matured),
      'matured_since_launch', count(*) filter (where matured and signed_up_at >= timestamptz '2026-12-14 00:00+02'),
      'activated_since_launch', count(*) filter (where matured and activated and signed_up_at >= timestamptz '2026-12-14 00:00+02'),
      'lite_since_launch', count(*) filter (where matured and activated_lite and signed_up_at >= timestamptz '2026-12-14 00:00+02'))
    into v_act from private.m_activation;

  select jsonb_build_object(
      'humans', (select count(*) from private.m_humans),
      'humans_since_14_dec', (select count(*) from private.m_humans where signed_up_at >= timestamptz '2026-12-14 00:00+02'),
      'ai_profiles', (select count(*) from public.profiles where is_ai_participant),
      'admin_profiles', (select count(*) from public.profiles where not is_ai_participant and role = 'admin'),
      'pickers_7d_all_profiles', (select count(distinct p.user_id) from public.predictions p where p.created_at > now() - interval '7 days'),
      'pickers_7d_humans', (select count(distinct p.user_id) from public.predictions p join private.m_humans h on h.user_id = p.user_id where p.created_at > now() - interval '7 days'),
      'picks_7d_all_profiles', (select count(*) from public.predictions p where p.created_at > now() - interval '7 days'),
      'picks_7d_humans', (select count(*) from public.predictions p join private.m_humans h on h.user_id = p.user_id where p.created_at > now() - interval '7 days'),
      'push_subscribers', (select count(distinct s.user_id) from public.push_subscriptions s join private.m_humans h on h.user_id = s.user_id where s.enabled),
      'marketing_optins', (select count(distinct c.user_id) from (
                             select distinct on (user_id, purpose) user_id, granted from public.consent_records
                              where user_id is not null and purpose in ('marketing_email','marketing_whatsapp')
                              order by user_id, purpose, created_at desc, seq desc) c
                            join private.m_humans h on h.user_id = c.user_id where c.granted),
      'private_leagues', (select count(*) from private.m_live_leagues where is_private),
      'leagues_2plus_members', (select count(*) from private.m_live_leagues),
      -- Started a sign-up (auth account exists, email confirmed or not) but never reached a profile. Counts only, no email or id is read.
      'signups_started_unfinished', (select count(*) from auth.users u where not coalesce(u.is_anonymous, false) and not exists (select 1 from public.profiles p where p.id = u.id)),
      'signups_unfinished_older_than_1d', (select count(*) from auth.users u where not coalesce(u.is_anonymous, false) and u.created_at < now() - interval '1 day' and not exists (select 1 from public.profiles p where p.id = u.id))
    ) into v_base;

  return jsonb_build_object(
    'generated_at', now(), 'current_week_start', v_cur, 'gate_date', date '2027-03-13',
    'weekly', v_weekly, 'cohorts', v_cohorts, 'retention', v_ret, 'activation', v_act, 'baseline', v_base);
end $$;
revoke all on function private.north_star_payload(int) from public, anon, authenticated;

create or replace function public.admin_north_star_panel(p_weeks int default 8) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'not_authorised'; end if;
  return private.north_star_payload(p_weeks);
end $$;
revoke all on function public.admin_north_star_panel(int) from public, anon;
grant execute on function public.admin_north_star_panel(int) to authenticated, service_role;

-- ---------------------------------------------------------------- daily funnel snapshots
alter table public.marketing_campaign_metrics
  add column if not exists signups_started bigint not null default 0,
  add column if not exists signups_completed bigint not null default 0,
  add column if not exists activated bigint not null default 0,
  add column if not exists activated_lite bigint not null default 0,
  add column if not exists w1_retained bigint not null default 0,
  add column if not exists w4_retained bigint not null default 0,
  add column if not exists push_optins bigint not null default 0,
  add column if not exists marketing_optins bigint not null default 0;

alter table public.marketing_campaign_metrics drop constraint if exists marketing_campaign_metrics_source_check;
alter table public.marketing_campaign_metrics add constraint marketing_campaign_metrics_source_check
  check (source in ('manual','meta_ads','meta_pixel','x','brevo','import','funnel_snapshot'));

-- Snapshot rows are written daily by the database; they must not flood the Marketing change log.
drop trigger if exists marketing_campaign_metrics_platform_update on public.marketing_campaign_metrics;
create trigger marketing_campaign_metrics_platform_update
  after insert or update on public.marketing_campaign_metrics
  for each row when (new.source is distinct from 'funnel_snapshot')
  execute function public.log_marketing_platform_update();
drop trigger if exists marketing_campaign_metrics_platform_delete on public.marketing_campaign_metrics;
create trigger marketing_campaign_metrics_platform_delete
  after delete on public.marketing_campaign_metrics
  for each row when (old.source is distinct from 'funnel_snapshot')
  execute function public.log_marketing_platform_update();

-- Weekly North Star history (one row per snapshot day; the panel stays readable if definitions change later).
create table if not exists public.north_star_snapshots (
  snapshot_date date primary key,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.north_star_snapshots enable row level security;
revoke all on public.north_star_snapshots from anon, authenticated;
grant select on public.north_star_snapshots to authenticated;
grant all on public.north_star_snapshots to service_role;
drop policy if exists north_star_snapshots_admin_read on public.north_star_snapshots;
create policy north_star_snapshots_admin_read on public.north_star_snapshots for select to authenticated using (public.is_admin());

-- Cumulative-to-date funnel per campaign (human sign-ups attributed by tracked link or utm_campaign).
-- 'started' counts consented join_started events carrying the campaign tag, so it undercounts visitors who declined Analytics.
create or replace function private.take_measurement_snapshot(p_date date default null) returns int
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  v_date date := coalesce(p_date, ((now() at time zone 'Africa/Johannesburg')::date - 1));
  v_n int := 0;
begin
  insert into public.north_star_snapshots (snapshot_date, payload)
  values (v_date, private.north_star_payload(12))
  on conflict (snapshot_date) do update set payload = excluded.payload, created_at = now();

  with c as (
    select mc.id, nullif(lower(mc.utm_campaign), '') as utm from public.marketing_campaigns mc),
  att as (
    select c.id as campaign_id, a.user_id
      from c join public.signup_attribution a on
           (a.first_link_id in (select l.id from public.marketing_links l where l.campaign_id = c.id)
            or (c.utm is not null and lower(a.first_campaign) = c.utm))
      join private.m_humans h on h.user_id = a.user_id),
  agg as (
    select att.campaign_id,
           count(*) as completed,
           count(*) filter (where ac.matured and ac.activated) as activated,
           count(*) filter (where ac.matured and ac.activated_lite) as lite,
           count(*) filter (where r.w1_matured and r.w1_any) as w1,
           count(*) filter (where r.w4_matured and r.w4_any) as w4,
           count(*) filter (where exists (select 1 from public.push_subscriptions s where s.user_id = att.user_id and s.enabled)) as push,
           count(*) filter (where exists (select 1 from private.m_reachable rr where rr.user_id = att.user_id)
                              and not exists (select 1 from public.push_subscriptions s where s.user_id = att.user_id and s.enabled)) as mkt_only
      from att join private.m_activation ac on ac.user_id = att.user_id
      left join private.m_retention r on r.user_id = att.user_id
     group by att.campaign_id)
  insert into public.marketing_campaign_metrics
    (campaign_id, metric_date, source, clicks, signups_started, signups_completed, registrations,
     activated, activated_lite, w1_retained, w4_retained, push_optins, marketing_optins, notes)
  select c.id, v_date, 'funnel_snapshot',
         coalesce((select sum(l.clicks) from public.marketing_links l where l.campaign_id = c.id), 0),
         coalesce((select count(*) from public.campaign_events e where e.event = 'join_started' and c.utm is not null and lower(e.utm_campaign) = c.utm), 0),
         coalesce(agg.completed, 0), coalesce(agg.completed, 0),
         coalesce(agg.activated, 0), coalesce(agg.lite, 0), coalesce(agg.w1, 0), coalesce(agg.w4, 0),
         coalesce(agg.push, 0), coalesce(agg.push, 0) + coalesce(agg.mkt_only, 0),
         'Cumulative to date, humans only. Started = consented join_started events. Written by the daily measurement snapshot.'
    from c left join agg on agg.campaign_id = c.id
  on conflict (campaign_id, metric_date, source) do update set
    clicks = excluded.clicks, signups_started = excluded.signups_started, signups_completed = excluded.signups_completed,
    registrations = excluded.registrations, activated = excluded.activated, activated_lite = excluded.activated_lite,
    w1_retained = excluded.w1_retained, w4_retained = excluded.w4_retained,
    push_optins = excluded.push_optins, marketing_optins = excluded.marketing_optins;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function private.take_measurement_snapshot(date) from public, anon, authenticated;

create or replace function public.admin_run_measurement_snapshot() returns int
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'not_authorised'; end if;
  return private.take_measurement_snapshot((now() at time zone 'Africa/Johannesburg')::date);
end $$;
revoke all on function public.admin_run_measurement_snapshot() from public, anon;
grant execute on function public.admin_run_measurement_snapshot() to authenticated, service_role;

-- 00:05 SAST every day (22:05 UTC), for the day that just ended.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('measurement-daily-snapshot', '5 22 * * *', 'select private.take_measurement_snapshot()');
  end if;
end $$;
