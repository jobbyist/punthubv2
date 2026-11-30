-- Capture first verified PFIE result persistence and settlement timing.
-- Kick-off + 105 minutes is an estimate, not an official full-time timestamp. The view labels all
-- resulting latency values as estimated so these samples are not misrepresented as exact match-end SLA data.

create table if not exists public.pfie_result_sla_events (
  fixture_id uuid primary key references public.fixtures(id) on delete cascade,
  provider_ref text not null,
  competition text not null,
  home text not null,
  away text not null,
  kickoff_at timestamptz not null,
  estimated_full_time_at timestamptz not null,
  first_result_persisted_at timestamptz not null,
  first_observation_seen_at timestamptz,
  first_home_score integer not null,
  first_away_score integer not null,
  latest_home_score integer not null,
  latest_away_score integer not null,
  last_score_correction_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.pfie_result_sla_events is
  'First verified PFIE score persistence per fixture. estimated_full_time_at is kickoff_at + 105 minutes, not an official full-time timestamp.';

create index if not exists pfie_result_sla_events_estimated_ft_idx
  on public.pfie_result_sla_events (estimated_full_time_at desc);

alter table public.pfie_result_sla_events enable row level security;
revoke all on public.pfie_result_sla_events from public, anon, authenticated;
grant select on public.pfie_result_sla_events to service_role;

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

  if tg_op = 'UPDATE' then
    if old.status = 'finished'
       and old.home_score is not distinct from new.home_score
       and old.away_score is not distinct from new.away_score
       and exists (
         select 1 from public.pfie_result_sla_events e where e.fixture_id = new.id
       ) then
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
    fixture_id,
    provider_ref,
    competition,
    home,
    away,
    kickoff_at,
    estimated_full_time_at,
    first_result_persisted_at,
    first_observation_seen_at,
    first_home_score,
    first_away_score,
    latest_home_score,
    latest_away_score
  ) values (
    new.id,
    new.provider_ref,
    new.competition,
    new.home,
    new.away,
    new.kickoff_at,
    new.kickoff_at + interval '105 minutes',
    now(),
    v_observation_seen_at,
    new.home_score,
    new.away_score,
    new.home_score,
    new.away_score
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

drop trigger if exists capture_pfie_result_sla_event on public.fixtures;
create trigger capture_pfie_result_sla_event
after insert or update of status, home_score, away_score, kickoff_at, competition, home, away
on public.fixtures
for each row
execute function public.capture_pfie_result_sla_event();

create or replace view public.pfie_result_sla_samples
with (security_invoker = true)
as
select
  e.fixture_id,
  e.provider_ref,
  e.competition,
  e.home,
  e.away,
  e.kickoff_at,
  e.estimated_full_time_at,
  e.first_result_persisted_at,
  e.first_observation_seen_at,
  e.first_home_score,
  e.first_away_score,
  e.latest_home_score,
  e.latest_away_score,
  e.last_score_correction_at,
  picks.first_pick_settled_at,
  picks.pick_count,
  duels.first_duel_settled_at,
  duels.duel_count,
  case
    when picks.first_pick_settled_at is null then duels.first_duel_settled_at
    when duels.first_duel_settled_at is null then picks.first_pick_settled_at
    else least(picks.first_pick_settled_at, duels.first_duel_settled_at)
  end as first_settlement_at,
  extract(epoch from (e.first_result_persisted_at - e.estimated_full_time_at)) / 60.0
    as estimated_full_time_to_result_minutes,
  case
    when picks.first_pick_settled_at is null and duels.first_duel_settled_at is null then null
    else extract(epoch from (
      case
        when picks.first_pick_settled_at is null then duels.first_duel_settled_at
        when duels.first_duel_settled_at is null then picks.first_pick_settled_at
        else least(picks.first_pick_settled_at, duels.first_duel_settled_at)
      end - e.estimated_full_time_at
    )) / 60.0
  end as estimated_full_time_to_first_settlement_minutes
from public.pfie_result_sla_events e
left join lateral (
  select min(pr.settled_at) as first_pick_settled_at, count(*)::integer as pick_count
  from public.predictions p
  join public.prediction_results pr on pr.prediction_id = p.id
  where p.fixture_id = e.fixture_id
) picks on true
left join lateral (
  select min(d.settled_at) as first_duel_settled_at, count(*)::integer as duel_count
  from public.duels d
  where d.fixture_id = e.fixture_id and d.settled_at is not null
) duels on true;

comment on view public.pfie_result_sla_samples is
  'Estimated SLA samples. Full-time is approximated as scheduled kick-off + 105 minutes; use only as a consistent operational proxy until actual final-whistle timestamps are available.';

revoke all on public.pfie_result_sla_samples from public, anon, authenticated;
grant select on public.pfie_result_sla_samples to service_role;

-- The settlement-priority watchdog previously stopped selecting pending fixtures after 12 hours.
-- Keep unsettled picks and active duels in the faster queue for 24 hours.
create or replace function public.pending_settlement_result_fixtures()
returns table(
  fixture_id uuid,
  provider text,
  provider_ref text,
  competition text,
  home text,
  away text,
  kickoff_at timestamptz,
  pending integer
)
language sql
stable
set search_path = public, pg_temp
as $$
  select
    f.id,
    f.provider,
    f.provider_ref,
    f.competition,
    f.home,
    f.away,
    f.kickoff_at,
    (
      select count(*)::integer
      from public.predictions p
      where p.fixture_id = f.id
        and not exists (
          select 1 from public.settlement_events s where s.prediction_id = p.id
        )
    ) + (
      select count(*)::integer
      from public.duels d
      where d.fixture_id = f.id and d.status = 'active'
    ) as pending
  from public.fixtures f
  where f.status in ('scheduled', 'live')
    and f.kickoff_at <= now() - interval '105 minutes'
    and f.kickoff_at >= now() - interval '24 hours'
    and (
      exists (
        select 1
        from public.predictions p
        where p.fixture_id = f.id
          and not exists (
            select 1 from public.settlement_events s where s.prediction_id = p.id
          )
      )
      or exists (
        select 1 from public.duels d
        where d.fixture_id = f.id and d.status = 'active'
      )
    )
  order by f.kickoff_at asc
  limit 200;
$$;

revoke all on function public.pending_settlement_result_fixtures() from public, anon, authenticated;
grant execute on function public.pending_settlement_result_fixtures() to service_role;
