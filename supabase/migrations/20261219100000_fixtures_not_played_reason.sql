-- A match that was never played says so on its fixture, with the reason and at least two independent sources
-- (owner, 19 Dec 2026). Picks on it are void, as for any cancelled match.
alter table public.fixtures
  add column if not exists status_reason text
    check (status_reason is null or char_length(status_reason) between 10 and 400),
  add column if not exists status_sources text[]
    check (status_sources is null or cardinality(status_sources) between 2 and 6);

comment on column public.fixtures.status_reason is
  'Why the match was not played (cancelled/postponed/abandoned), shown on the fixture. Set with admin_mark_fixture_not_played.';
comment on column public.fixtures.status_sources is
  'At least two https pages from different sites that support status_reason.';

-- A fixture sync must not bring back a match marked as not played: its schedule entry is the thing that was wrong.
create or replace function private.fixtures_keep_not_played()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.status_reason is not null
     and old.status in ('cancelled', 'postponed', 'abandoned')
     and new.status_reason is not distinct from old.status_reason then
    new.status := old.status;
    new.home_score := old.home_score;
    new.away_score := old.away_score;
  end if;
  return new;
end;
$$;

drop trigger if exists fixtures_keep_not_played on public.fixtures;
create trigger fixtures_keep_not_played
  before update on public.fixtures
  for each row execute function private.fixtures_keep_not_played();

-- Admin only. Two or more https sources from different sites are required, so the reason rests on verified facts.
create or replace function public.admin_mark_fixture_not_played(
  p_fixture uuid,
  p_reason text,
  p_sources text[]
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text;
  v_hosts int;
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  if p_reason is null or char_length(trim(p_reason)) not between 10 and 400 then
    raise exception 'reason_required';
  end if;
  if p_sources is null or exists (select 1 from unnest(p_sources) s where s !~ '^https://[^/\s]+') then
    raise exception 'sources_invalid';
  end if;
  select count(distinct regexp_replace(lower(substring(s from '^https://([^/:?#]+)')), '^www\.', ''))
    into v_hosts from unnest(p_sources) s;
  if v_hosts < 2 then
    raise exception 'two_sources_required';
  end if;
  select status into v_status from public.fixtures where id = p_fixture for update;
  if v_status is null then
    raise exception 'fixture_not_found';
  end if;
  if v_status = 'finished' then
    raise exception 'fixture_finished';
  end if;
  update public.fixtures
     set status = 'cancelled',
         home_score = null,
         away_score = null,
         status_reason = trim(p_reason),
         status_sources = p_sources
   where id = p_fixture;
end;
$$;

revoke all on function public.admin_mark_fixture_not_played(uuid, text, text[]) from public, anon;
grant execute on function public.admin_mark_fixture_not_played(uuid, text, text[]) to authenticated, service_role;

-- The two fixtures found on 19 Dec 2026, each checked against two independent sources.
update public.fixtures
   set status = 'cancelled',
       status_reason = 'Not played on 18 December 2026. Borussia Mönchengladbach v Eintracht Frankfurt was played on 12 December 2026 and ended 2-2; Puntr listed it again with the wrong date.',
       status_sources = array[
         'https://www.espn.com/soccer/match/_/gameId/401884705/eintracht-frankfurt-borussia-monchengladbach',
         'https://api.openligadb.de/getmatchdata/83268'
       ]
 where id = '666e3fc8-42d6-431b-8797-a36e33affb85' and status = 'scheduled';

update public.fixtures
   set status = 'cancelled',
       status_reason = 'Not played on 13 December 2026. FC Twente''s home match against Sparta Rotterdam is still to come, in February 2027.',
       status_sources = array[
         'https://www.espn.com/soccer/club/_/id/152/fc-twente',
         'https://www.transfermarkt.nl/spielbericht/index/spielbericht/4973834'
       ]
 where id = '3e1ae848-6774-439b-baec-aebaae62eac3' and status = 'scheduled';
