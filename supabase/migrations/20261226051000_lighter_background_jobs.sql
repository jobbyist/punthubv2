-- Lighter background jobs for the free database (owner, 26 Dec 2026).
-- 1. Six jobs that run every one to three minutes first ask the database whether there is anything to do, and only
--    then call the site. An idle run is one small local query in place of a web call and up to six API requests.
-- 2. The Parallel spend sums read two small covering indexes in place of the month's whole call log.
-- 3. The PFIE history ingest compares each distinct observation once, and writes an audit row only when it changed
--    something (it had written 9,639 unchanged ones, 38 MB, in a week).
-- Nothing members see changes. To undo: point the six jobs back at public.invoke_cron(<path>[, <timeout>]).

-- 1. Is there work for this job? -----------------------------------------------------------------------------------
create or replace function private.cron_has_work(p_job text, p_now timestamptz default now())
returns boolean
language plpgsql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
begin
  -- Safety net: every job still runs in full twice an hour, whatever the checks below say.
  if extract(minute from p_now)::int % 30 <= 1 then return true; end if;

  case p_job
    when 'live-scores' then
      -- The job's own first check: with live scores off it does nothing.
      if not exists (select 1 from public.live_score_settings where id and enabled) then return false; end if;
      return exists (
          -- Its own window (kick-off minus 15 minutes to plus 3 hours), one minute wider on each side.
          select 1 from public.fixtures f
          where f.sport = 'soccer'
            and f.kickoff_at between p_now - interval '181 minutes' and p_now + interval '16 minutes'
            and f.status not in ('finished', 'postponed', 'abandoned', 'cancelled'))
        -- A score read in the last 10 minutes may still owe a full-time alert.
        or exists (select 1 from public.live_scores s where s.fetched_at > p_now - interval '10 minutes')
        -- Old scores to clear away.
        or exists (select 1 from public.live_scores s where s.fetched_at < p_now - interval '6 hours')
        -- An open "live scores are stale" alert to clear.
        or exists (select 1 from public.admin_notifications n where n.kind = 'live_scores_stale' and n.done_at is null);

    when 'settle' then
      return exists (select 1 from public.pending_settlements())
        or exists (select 1 from public.duels_to_settle())
        or exists (
          select 1 from public.duels d join public.fixtures f on f.id = d.fixture_id
          where d.status = 'pending' and f.kickoff_at <= p_now);

    when 'practice-tick' then
      return not exists (select 1 from public.practice_seasons s where s.status = 'active')
        -- A full-time score is due.
        or exists (
          select 1 from public.practice_seasons s join public.practice_fixtures f on f.season_id = s.id
          where s.status = 'active' and f.status = 'scheduled'
            and f.kickoff_at <= p_now - make_interval(secs => s.full_time_seconds))
        -- A pick waits for its points.
        or exists (
          select 1 from public.practice_predictions p join public.practice_fixtures f on f.id = p.fixture_id
          where p.result is null and f.status = 'finished')
        -- The season is over and can close.
        or exists (
          select 1 from public.practice_seasons s
          where s.status = 'active' and not exists (
            select 1 from public.practice_fixtures f where f.season_id = s.id and f.status = 'scheduled'));

    when 'personalized-push' then
      return exists (
        select 1 from public.notification_channel_deliveries d
        where (d.channel in ('push', 'in_app') and d.status = 'queued' and d.scheduled_at <= p_now)
           or (d.channel = 'push' and d.status = 'sending' and d.claimed_at <= p_now - interval '5 minutes'));

    when 'puntpicks-worker' then
      return exists (
        select 1 from public.puntpicks_runs r
        where r.status = 'queued'
           or (r.status = 'drafting' and r.updated_at < p_now - interval '270 seconds'));

    when 'settlement-feed-finals' then
      -- A match with open picks that ended in the last day, or an older one in its turn (every 35 minutes, the same
      -- turn as olderOpenPicksDue in src/lib/sports/store.server.ts).
      return exists (select 1 from public.pending_settlement_result_fixtures())
        or floor(extract(epoch from p_now) / 300)::bigint % 7 = 0;

    else
      return true;
  end case;
exception when others then
  -- When in doubt, run the job.
  return true;
end;
$$;

create or replace function private.invoke_cron_if_work(p_job text, p_path text, p_timeout_ms integer default 120000)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
begin
  if not private.cron_has_work(p_job) then return false; end if;
  perform public.invoke_cron(p_path, p_timeout_ms);
  return true;
end;
$$;

revoke all on function private.cron_has_work(text, timestamptz) from public, anon, authenticated;
revoke all on function private.invoke_cron_if_work(text, text, integer) from public, anon, authenticated;

do $do$
declare
  j record;
begin
  for j in
    select * from (values
      ('live-scores', 'live-scores', '/api/cron/live-scores', 120000),
      ('settle', 'settle', '/api/cron/settle', 15000),
      ('practice-tick', 'practice-tick', '/api/cron/practice-tick', 120000),
      ('personalized-push-delivery', 'personalized-push', '/api/cron/personalized-push', 120000),
      ('puntpicks-worker', 'puntpicks-worker', '/api/cron/puntpicks-worker', 120000),
      ('settlement-feed-finals', 'settlement-feed-finals', '/api/cron/sync-results?feed=1', 60000)
    ) v(jobname, job, path, timeout_ms)
  loop
    -- Same name, id and schedule; only the command changes.
    perform cron.alter_job(
      c.jobid,
      command := format('select private.invoke_cron_if_work(%L, %L, %s)', j.job, j.path, j.timeout_ms)
    )
    from cron.job c where c.jobname = j.jobname;
  end loop;
end
$do$;

-- 2. Spend sums ----------------------------------------------------------------------------------------------------
create index if not exists api_call_events_pfie_cost_idx
  on public.api_call_events (provider, claimed_at) include (estimated_cost_usd)
  where feature like 'pfie:%';
create index if not exists api_call_events_synthetic_cost_idx
  on public.api_call_events (claimed_at) include (provider, estimated_cost_usd)
  where feature like 'synthetic:%' or feature like 'ai-community:%';

-- 3. History ingest -------------------------------------------------------------------------------------------------
-- Same rows, same rules and same return value as 20261220010100.
CREATE OR REPLACE FUNCTION public.ingest_verified_pfie_observations_to_team_results(p_competition_key text, p_match_date date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_row record;
  v_count integer := 0;
  v_fixture_ids uuid[] := array[]::uuid[];
  v_evidence jsonb := '[]'::jsonb;
  v_corrected_count integer := 0;
  v_score_corrected boolean := false;
  v_changed boolean := false;
  v_changed_count integer := 0;
begin
  if p_competition_key not in ('psl','epl','championship','laliga','ucl','uecl','bundesliga','seriea','ligue1','caf-cc') then
    raise exception 'competition_outside_pfie_launch_scope';
  end if;

  for v_row in
    -- The same page is read many times, so each distinct observation is kept once and its team keys worked out once.
    with seen as materialized (
      select d.*, private.pfie_team_match_key(d.home) as home_key, private.pfie_team_match_key(d.away) as away_key
      from (
        select x.match_date,x.home,x.away,x.home_score,x.away_score,x.domain,max(x.created_at) as created_at
        from public.pfie_observations x
        where x.competition=p_competition_key and x.accepted=true and x.domain is not null
          and (p_match_date is null or x.match_date=p_match_date)
        group by x.match_date,x.home,x.away,x.home_score,x.away_score,x.domain
      ) d
    )
    select
      f.id as fixture_id,
      f.competition,
      (f.kickoff_at at time zone 'Africa/Johannesburg')::date as match_date,
      f.home,f.away,f.home_score,f.away_score,
      array_agg(distinct o.domain order by o.domain) as source_domains,
      count(distinct private.pfie_publisher_key(o.domain))::integer as publisher_count,
      max(o.created_at) as verified_at
    from public.fixtures f
    join seen o
      on o.match_date=(f.kickoff_at at time zone 'Africa/Johannesburg')::date
      and o.home_key=private.pfie_team_match_key(f.home)
      and o.away_key=private.pfie_team_match_key(f.away)
      and o.home_score=f.home_score
      and o.away_score=f.away_score
    where lower(f.competition)=lower(case p_competition_key
      when 'psl' then 'Betway Premiership'
      when 'epl' then 'Premier League'
      when 'championship' then 'EFL Championship'
      when 'laliga' then 'La Liga'
      when 'ucl' then 'UEFA Champions League'
      when 'uecl' then 'UEFA Conference League'
      when 'bundesliga' then 'Bundesliga'
      when 'seriea' then 'Serie A'
      when 'ligue1' then 'Ligue 1'
      when 'caf-cc' then 'CAF Confederation Cup'
    end)
      and f.status='finished'
      and f.home_score is not null and f.away_score is not null
      and (p_match_date is null or (f.kickoff_at at time zone 'Africa/Johannesburg')::date=p_match_date)
    group by f.id
    having count(distinct private.pfie_publisher_key(o.domain))>=2
    order by f.kickoff_at
  loop
    v_score_corrected := false;
    v_changed := false;
    if exists (
      select 1 from public.team_results tr
      where tr.competition_key=p_competition_key
        and tr.match_date=v_row.match_date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
        and (tr.home_score is distinct from v_row.home_score or tr.away_score is distinct from v_row.away_score)
    ) then
      update public.team_results tr
      set home_score=v_row.home_score, away_score=v_row.away_score, updated_at=v_row.verified_at
      where tr.competition_key=p_competition_key and tr.match_date=v_row.match_date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
        and v_row.verified_at > coalesce(tr.updated_at,tr.created_at);
      if not found then continue; end if;
      v_score_corrected := true;
      v_changed := true;
      v_corrected_count := v_corrected_count+1;
    end if;

    if exists (
      select 1 from public.team_results tr
      where tr.competition_key=p_competition_key
        and tr.match_date=v_row.match_date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
    ) then
      update public.team_results tr
      set source_domains=(
        select array_agg(distinct d.domain order by d.domain)
        from unnest(coalesce(tr.source_domains,array[]::text[]) || v_row.source_domains) d(domain)
      )
      where tr.competition_key=p_competition_key
        and tr.match_date=v_row.match_date
        and private.pfie_team_match_key(tr.home)=private.pfie_team_match_key(v_row.home)
        and private.pfie_team_match_key(tr.away)=private.pfie_team_match_key(v_row.away)
        and tr.source_domains is distinct from (
          select array_agg(distinct d.domain order by d.domain)
          from unnest(coalesce(tr.source_domains,array[]::text[]) || v_row.source_domains) d(domain)
        );
      if found then v_changed := true; end if;
    else
      insert into public.team_results(competition_key,competition,match_date,home,away,home_score,away_score,source_domains,updated_at)
      values(p_competition_key,v_row.competition,v_row.match_date,v_row.home,v_row.away,
        v_row.home_score,v_row.away_score,v_row.source_domains,v_row.verified_at);
      v_changed := true;
    end if;

    v_count := v_count+1;
    -- Only a row this run wrote or corrected goes into the audit record.
    continue when not v_changed;
    v_changed_count := v_changed_count+1;
    v_fixture_ids := array_append(v_fixture_ids,v_row.fixture_id);
    v_evidence := v_evidence || jsonb_build_array(jsonb_build_object(
      'fixture_id',v_row.fixture_id,'match_date',v_row.match_date,
      'home',v_row.home,'away',v_row.away,'score',v_row.home_score||'-'||v_row.away_score,
      'domains',v_row.source_domains,'publisher_count',v_row.publisher_count,'verified_at',v_row.verified_at,'score_corrected',v_score_corrected
    ));
  end loop;

  if v_changed_count>0 then
    insert into public.admin_actions(admin_id,action,target,detail)
    values(null,'pfie_verified_observation_history_ingestion','team_results:'||p_competition_key,
      jsonb_build_object('actor_type','system','reason','Promote accepted two-publisher PFIE result observations into canonical history',
        'competition_key',p_competition_key,'match_date',p_match_date,'rows_ingested_or_reconciled',v_changed_count,'rows_checked',v_count,
        'fixture_ids',v_fixture_ids,'evidence',v_evidence,'publisher_threshold',2,'score_corrections',v_corrected_count));
  end if;

  return v_count;
end;
$function$;

-- 4. Admin > Platform Updates ---------------------------------------------------------------------------------------
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Lighter database: jobs that rest when there is nothing to do',
       'Six frequent jobs first check whether there is work and only then call the site. Old matches with open picks are looked up every 35 minutes instead of nonstop, two spend sums use small indexes, and the results history writes an audit row only when something changed. Member pages send one request where several parts asked for the same thing.',
       'maintenance', 'in_progress', 'high', 50,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (
  select 1 from public.platform_implementation_tasks t
  where t.title = 'Lighter database: jobs that rest when there is nothing to do');
