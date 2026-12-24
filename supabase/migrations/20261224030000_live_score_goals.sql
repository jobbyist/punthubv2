-- Goals of a live match for the match room's "What happened" (owner approved the match room design, 23 Dec 2026).
-- Written by a trigger whenever a stored live score goes up by exactly one goal, so no feed or job changes. Unofficial,
-- like the scores it comes from: nothing settles from it. Holds no personal data.
create table if not exists public.live_score_goals (
  id uuid primary key default gen_random_uuid(),
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  side text not null check (side in ('home', 'away')),
  home_score integer not null check (home_score >= 0),
  away_score integer not null check (away_score >= 0),
  minute text,
  created_at timestamptz not null default now(),
  unique (fixture_id, home_score, away_score)
);
alter table public.live_score_goals enable row level security;
create policy live_score_goals_read on public.live_score_goals for select to anon, authenticated using (true);
revoke insert, update, delete on public.live_score_goals from anon, authenticated;
grant select on public.live_score_goals to anon, authenticated;
create index if not exists live_score_goals_fixture on public.live_score_goals (fixture_id, created_at desc);

create or replace function private.record_live_goal() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_home integer := case when tg_op = 'UPDATE' then old.home_score else 0 end;
  v_away integer := case when tg_op = 'UPDATE' then old.away_score else 0 end;
begin
  -- A score that goes down was corrected (a goal ruled out): forget the goals it no longer contains.
  if new.home_score < v_home or new.away_score < v_away then
    delete from public.live_score_goals g
     where g.fixture_id = new.fixture_id and (g.home_score > new.home_score or g.away_score > new.away_score);
    return null;
  end if;
  -- Exactly one goal: we know whose it was and when. Bigger jumps are left out rather than guessed.
  if (new.home_score - v_home) + (new.away_score - v_away) = 1 then
    insert into public.live_score_goals (fixture_id, side, home_score, away_score, minute)
    values (new.fixture_id, case when new.home_score > v_home then 'home' else 'away' end,
            new.home_score, new.away_score, case when new.state in ('in_play', 'extra_time') then new.minute end)
    on conflict (fixture_id, home_score, away_score) do nothing;
  end if;
  return null;
exception when others then
  -- The timeline is a nicety: it must never stop a live score from being saved.
  raise warning 'live goal not recorded: %', sqlerrm;
  return null;
end;
$$;
revoke all on function private.record_live_goal() from public, anon, authenticated;

drop trigger if exists live_scores_record_goal on public.live_scores;
create trigger live_scores_record_goal
  after insert or update of home_score, away_score on public.live_scores
  for each row execute function private.record_live_goal();
