-- Live scores for every fixture we cover (Platform Updates 1130).
-- Display only. Live scores live in their own table, never in `fixtures`, and nothing here touches PFIE
-- settlement, the 30-minute SLA, the hash-chained pick log or pick grading. A verified PFIE result still settles picks.

-- 1. Switches. One row. `enabled` is the kill switch (starts OFF; switched on in Admin > System after the check).
--    `apisports_display_enabled` stays OFF until the owner confirms the API-Sports plan allows commercial display.
create table if not exists public.live_score_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  apisports_display_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
alter table public.live_score_settings enable row level security;
drop policy if exists live_score_settings_read on public.live_score_settings;
create policy live_score_settings_read on public.live_score_settings
  for select to anon, authenticated using (true);
drop policy if exists live_score_settings_admin_write on public.live_score_settings;
create policy live_score_settings_admin_write on public.live_score_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.live_score_settings from anon, authenticated;
grant select on public.live_score_settings to anon, authenticated;
grant update (enabled, apisports_display_enabled, updated_at, updated_by) on public.live_score_settings to authenticated;
grant all on public.live_score_settings to service_role;
insert into public.live_score_settings (id) values (true) on conflict (id) do nothing;

create or replace function public.live_scores_enabled()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select enabled from public.live_score_settings where id), false);
$$;
revoke all on function public.live_scores_enabled() from public;
grant execute on function public.live_scores_enabled() to anon, authenticated, service_role;

-- 2. The live scores. One row per fixture in play; written only by the server poller (service role).
create table if not exists public.live_scores (
  fixture_id uuid primary key references public.fixtures (id) on delete cascade,
  home_score smallint not null check (home_score >= 0),
  away_score smallint not null check (away_score >= 0),
  state text not null check (state in ('in_play', 'half_time', 'extra_time', 'penalties', 'finished')),
  minute text check (minute is null or minute ~ '^[0-9]{1,3}(\+[0-9]{1,2})?''?$'),
  source text not null check (source in ('espn', 'apisports')),
  fetched_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.live_scores replica identity full; -- so Realtime DELETE events carry the fixture id
create index if not exists live_scores_fetched_idx on public.live_scores (fetched_at desc);
alter table public.live_scores enable row level security;
drop policy if exists live_scores_read on public.live_scores;
-- Members and guests can read, and only while the kill switch is on: switching it off hides every score at once.
create policy live_scores_read on public.live_scores
  for select to anon, authenticated using (public.live_scores_enabled());
revoke all on public.live_scores from anon, authenticated;
grant select on public.live_scores to anon, authenticated;
grant all on public.live_scores to service_role;

-- 3. Feed health and call counts (admin only).
create table if not exists public.live_score_feed_health (
  source text primary key check (source in ('espn', 'apisports')),
  last_attempt_at timestamptz,
  last_ok_at timestamptz,
  last_error text,
  last_polled_fixtures integer not null default 0,
  last_calls integer not null default 0,
  calls_today integer not null default 0,
  calls_date date,
  calls_total bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.live_score_feed_health enable row level security;
drop policy if exists live_score_feed_health_admin on public.live_score_feed_health;
create policy live_score_feed_health_admin on public.live_score_feed_health
  for select to authenticated using (public.is_admin());
revoke all on public.live_score_feed_health from anon, authenticated;
grant select on public.live_score_feed_health to authenticated;
grant all on public.live_score_feed_health to service_role;
insert into public.live_score_feed_health (source) values ('espn'), ('apisports') on conflict (source) do nothing;

-- 4. Open pages update without a refresh (Supabase Realtime; the page falls back to short polling).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'live_scores'
     ) then
    alter publication supabase_realtime add table public.live_scores;
  end if;
end $$;

-- 5. The poller runs every minute; it returns at once when no fixture is in its window or the switch is off.
select cron.unschedule('live-scores') where exists (select 1 from cron.job where jobname = 'live-scores');
select cron.schedule('live-scores', '* * * * *', $$select public.invoke_cron('/api/cron/live-scores')$$);

-- 6. Platform Updates.
update public.platform_implementation_tasks
set status = 'in_progress', progress = 80, updated_at = now()
where sort_order = 1130;
