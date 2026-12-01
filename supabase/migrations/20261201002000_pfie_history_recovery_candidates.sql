-- Recover finished PFIE fixtures that have not yet reached the two-publisher team_results ledger.
-- The worker only fetches additional source evidence; it never changes fixture scores or relaxes consensus.

create table if not exists public.pfie_history_recovery_attempts (
  fixture_id uuid primary key references public.fixtures(id) on delete cascade,
  attempts integer not null default 0,
  last_attempt_at timestamptz,
  last_accepted_publishers integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.pfie_history_recovery_attempts enable row level security;
revoke all on public.pfie_history_recovery_attempts from public, anon, authenticated;
grant select, insert, update on public.pfie_history_recovery_attempts to service_role;
create index if not exists pfie_history_recovery_attempts_last_attempt_idx
  on public.pfie_history_recovery_attempts (last_attempt_at);

create or replace function public.pfie_unreconciled_finished_fixtures(
  p_lookback_days integer default 42,
  p_limit integer default 6
)
returns table (
  fixture_id uuid,
  competition_key text,
  competition text,
  home text,
  away text,
  kickoff_at timestamptz,
  home_score integer,
  away_score integer,
  accepted_publishers integer,
  attempts integer
)
language sql
stable
security definer
set search_path = public, private, pg_temp
as $$
  with scoped as (
    select
      f.id,
      case f.competition
        when 'Betway Premiership' then 'psl'
        when 'Premier League' then 'epl'
        when 'EFL Championship' then 'championship'
        when 'La Liga' then 'laliga'
        when 'UEFA Champions League' then 'ucl'
        when 'UEFA Conference League' then 'uecl'
        when 'Bundesliga' then 'bundesliga'
        when 'Serie A' then 'seriea'
        when 'Ligue 1' then 'ligue1'
        when 'CAF Confederation Cup' then 'caf-cc'
        else null
      end as key,
      f.competition,
      f.home,
      f.away,
      f.kickoff_at,
      f.home_score,
      f.away_score
    from public.fixtures f
    where f.provider = 'pfie'
      and f.status = 'finished'
      and f.home_score is not null
      and f.away_score is not null
      and f.kickoff_at >= now() - make_interval(days => greatest(1, least(coalesce(p_lookback_days, 42), 90)))
  ),
  candidates as (
    select
      s.*,
      coalesce(e.accepted_publishers, 0)::integer as accepted_publishers,
      coalesce(a.attempts, 0)::integer as attempts,
      a.last_attempt_at
    from scoped s
    left join public.pfie_history_recovery_attempts a on a.fixture_id = s.id
    left join lateral (
      select count(distinct private.pfie_publisher_key(o.domain))::integer as accepted_publishers
      from public.pfie_observations o
      where o.competition = s.key
        and o.match_date = (s.kickoff_at at time zone 'Africa/Johannesburg')::date
        and private.pfie_team_match_key(o.home) = private.pfie_team_match_key(s.home)
        and private.pfie_team_match_key(o.away) = private.pfie_team_match_key(s.away)
        and o.status = 'finished'
        and o.accepted = true
        and o.home_score = s.home_score
        and o.away_score = s.away_score
    ) e on true
    where s.key is not null
      and not exists (
        select 1
        from public.team_results tr
        where tr.competition_key = s.key
          and tr.match_date = (s.kickoff_at at time zone 'Africa/Johannesburg')::date
          and private.pfie_team_match_key(tr.home) = private.pfie_team_match_key(s.home)
          and private.pfie_team_match_key(tr.away) = private.pfie_team_match_key(s.away)
          and tr.home_score = s.home_score
          and tr.away_score = s.away_score
      )
      and (
        a.last_attempt_at is null
        or a.last_attempt_at < now() - case coalesce(a.attempts, 0)
          when 1 then interval '6 hours'
          when 2 then interval '24 hours'
          else interval '72 hours'
        end
      )
  )
  select
    c.id,
    c.key,
    c.competition,
    c.home,
    c.away,
    c.kickoff_at,
    c.home_score,
    c.away_score,
    c.accepted_publishers,
    c.attempts
  from candidates c
  where c.accepted_publishers < 2
  order by c.accepted_publishers desc, c.kickoff_at asc
  limit greatest(1, least(coalesce(p_limit, 6), 12));
$$;

comment on function public.pfie_unreconciled_finished_fixtures(integer, integer) is
  'Returns recent finished PFIE launch fixtures missing an exact canonical team_results record, prioritising fixtures with one accepted publisher. Read-only; does not lower the two-publisher gate.';

revoke all on function public.pfie_unreconciled_finished_fixtures(integer, integer) from public, anon, authenticated;
grant execute on function public.pfie_unreconciled_finished_fixtures(integer, integer) to service_role;

-- Do not create false SLA samples when a historical finished fixture is re-upserted for evidence recovery.
create or replace function public.capture_pfie_result_sla_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_competition_key text;
  v_observation_seen_at timestamptz;
begin
  if new.provider <> 'pfie'
     or new.status <> 'finished'
     or new.home_score is null
     or new.away_score is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status = 'finished' then
    if not exists (
      select 1 from public.pfie_result_sla_events e where e.fixture_id = new.id
    ) then
      return new;
    end if;
    if old.home_score is not distinct from new.home_score
       and old.away_score is not distinct from new.away_score then
      return new;
    end if;
  end if;

  v_competition_key := case new.competition
    when 'Betway Premiership' then 'psl'
    when 'Premier League' then 'epl'
    when 'EFL Championship' then 'championship'
    when 'La Liga' then 'laliga'
    when 'UEFA Champions League' then 'ucl'
    when 'UEFA Conference League' then 'uecl'
    when 'Bundesliga' then 'bundesliga'
    when 'Serie A' then 'seriea'
    when 'Ligue 1' then 'ligue1'
    when 'CAF Confederation Cup' then 'caf-cc'
    else null
  end;

  if v_competition_key is not null then
    select min(o.created_at)
      into v_observation_seen_at
    from public.pfie_observations o
    where o.competition = v_competition_key
      and o.match_date = (new.kickoff_at at time zone 'Africa/Johannesburg')::date
      and lower(trim(o.home)) = lower(trim(new.home))
      and lower(trim(o.away)) = lower(trim(new.away))
      and o.status = 'finished'
      and o.accepted = true
      and o.home_score = new.home_score
      and o.away_score = new.away_score;
  end if;

  insert into public.pfie_result_sla_events (
    fixture_id, provider_ref, competition, home, away, kickoff_at, estimated_full_time_at,
    first_result_persisted_at, first_observation_seen_at, first_home_score, first_away_score,
    latest_home_score, latest_away_score
  ) values (
    new.id, new.provider_ref, new.competition, new.home, new.away, new.kickoff_at,
    new.kickoff_at + interval '105 minutes', now(), v_observation_seen_at,
    new.home_score, new.away_score, new.home_score, new.away_score
  )
  on conflict (fixture_id) do update set
    latest_home_score = excluded.latest_home_score,
    latest_away_score = excluded.latest_away_score,
    last_score_correction_at = case
      when public.pfie_result_sla_events.latest_home_score is distinct from excluded.latest_home_score
        or public.pfie_result_sla_events.latest_away_score is distinct from excluded.latest_away_score
      then now()
      else public.pfie_result_sla_events.last_score_correction_at
    end,
    first_observation_seen_at = coalesce(
      public.pfie_result_sla_events.first_observation_seen_at,
      excluded.first_observation_seen_at
    ),
    updated_at = now();

  return new;
end;
$$;

revoke all on function public.capture_pfie_result_sla_event() from public, anon, authenticated;

select cron.schedule(
  'pfie-history-recovery',
  '*/15 * * * *',
  $$select public.invoke_cron('/api/cron/pfie-history-recovery', 90000)$$
);
