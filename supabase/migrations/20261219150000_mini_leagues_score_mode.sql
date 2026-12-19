-- Mini-Leagues: Simple score mode (owner approved the plan and all five decisions, 19 Dec 2026).
-- Members of a "Simple score" league guess the full-time score of each match in the league's 1 to 3 competitions:
-- 3 points for the exact score, 2 for the right result and goal difference, 1 for the right result only.
-- Score guesses live in their own table, can be changed or cleared until kick-off, are never hashed, never graded for
-- units or ROI and never reach the public record, leaderboards, Tipster Support, PuntPicks or duels.
-- No per-pick PuntPoints (decision 3); the weekly league bonuses still apply. Score picks count toward Weekly Active
-- Predictors in a separate line, next to the public-pick figure (decision 4).
-- Release: members can choose the mode from Fri 8 Jan 2027 07:00 SAST (score_mode_open); admins can test before.
-- Existing leagues keep 'markets' by the column default: no data moves.
-- League limits are unchanged here: score leagues count toward the same per-member cap and member cap as market
-- leagues, so the office-pool limits plan (join 10 / captain 5 / 100 members) applies to both modes as it lands.

-- ---------------------------------------------------------------- schema
alter table public.leagues
  add column if not exists scoring_mode text not null default 'markets';
do $$ begin
  alter table public.leagues add constraint leagues_scoring_mode_check check (scoring_mode in ('markets', 'score'));
exception when duplicate_object then null; end $$;

create table if not exists public.league_score_picks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  home_goals smallint not null check (home_goals between 0 and 9),
  away_goals smallint not null check (away_goals between 0 and 9),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, fixture_id)
);
create index if not exists league_score_picks_fixture_idx on public.league_score_picks(fixture_id);
alter table public.league_score_picks enable row level security;
drop policy if exists score_picks_own_read on public.league_score_picks;
create policy score_picks_own_read on public.league_score_picks
  for select to authenticated using (user_id = auth.uid());
-- No insert/update/delete policy: members write only through save_score_pick / clear_score_pick.
revoke insert, update, delete on public.league_score_picks from anon, authenticated;
comment on table public.league_score_picks is
  'Simple score Mini-League guesses. League-only: never part of predictions, the hash chain, units, ROI or public leaderboards.';

-- ---------------------------------------------------------------- helpers
-- Points for one guess against a final score; null while there is no final score.
create or replace function public.score_pick_points(p_home int, p_away int, p_final_home int, p_final_away int)
returns int language sql immutable set search_path = public as $$
  select case
    when p_final_home is null or p_final_away is null or p_home is null or p_away is null then null
    when p_home = p_final_home and p_away = p_final_away then 3
    when sign(p_home - p_away) = sign(p_final_home - p_final_away)
         and (p_home - p_away) = (p_final_home - p_final_away) then 2
    when sign(p_home - p_away) = sign(p_final_home - p_final_away) then 1
    else 0 end;
$$;

-- The mode opens to members on Fri 8 Jan 2027 at 07:00 SAST; admins can test it before then.
create or replace function public.score_mode_open()
returns boolean language sql stable security definer set search_path = public as $$
  select now() >= timestamptz '2027-01-08 07:00:00+02' or coalesce(public.is_admin(), false);
$$;

-- 1 to 3 distinct, non-empty competition names, or null when the list is not valid.
create or replace function private.score_mode_competitions(p_competitions text[])
returns text[] language sql immutable set search_path = public as $$
  select case when count(*) between 1 and 3 then array_agg(c order by c) end
    from (select distinct trim(x) c from unnest(coalesce(p_competitions, '{}'::text[])) x where trim(x) <> '') s;
$$;

-- Per-member counts for a score league between two SAST kick-off dates (internal: not member-gated).
create or replace function private.league_score_counts(p_league uuid, p_from date default null, p_to date default null)
returns table (user_id uuid, settled int, exact int, goal_diff int, result_only int, points int)
language sql stable security definer set search_path = public as $$
  with l as (select * from public.leagues where id = p_league and scoring_mode = 'score')
  select m.user_id,
    count(x.pts)::int,
    count(*) filter (where x.pts = 3)::int,
    count(*) filter (where x.pts = 2)::int,
    count(*) filter (where x.pts = 1)::int,
    coalesce(sum(x.pts), 0)::int
  from l
  join public.league_members m on m.league_id = l.id and m.left_at is null
  left join lateral (
    select case when f.status = 'finished'
             then public.score_pick_points(sp.home_goals, sp.away_goals, f.home_score, f.away_score) end as pts
      from public.league_score_picks sp
      join public.fixtures f on f.id = sp.fixture_id
     where sp.user_id = m.user_id
       and sp.updated_at < f.kickoff_at
       and f.kickoff_at >= l.starts_at and (l.ends_at is null or f.kickoff_at <= l.ends_at)
       and (l.competitions is null or f.competition = any(l.competitions))
       and (p_from is null or (f.kickoff_at at time zone 'Africa/Johannesburg')::date >= p_from)
       and (p_to is null or (f.kickoff_at at time zone 'Africa/Johannesburg')::date < p_to)
  ) x on true
  group by m.user_id;
$$;
revoke all on function private.league_score_counts(uuid, date, date) from public, anon, authenticated;

-- ---------------------------------------------------------------- standings
-- Same columns as before, so league_scores_core, league_standings, public_league_standings, the share cards,
-- the giveaway and the weekly bonuses keep working. Market leagues are unchanged. Score leagues count a guess
-- by the match's kick-off week; "correct" is a right result (1+ points) and ranking needs 3 settled guesses.
create or replace function public.league_scores_range(p_league uuid, p_from date default null, p_to date default null)
returns table(user_id uuid, username text, avatar_url text, picks_settled integer, correct integer, points integer,
              accuracy numeric, ranked boolean)
language sql stable security definer set search_path to 'public' as $$
  with l as (select * from leagues where id = p_league),
  mk as (
    select m.user_id,
      count(*) filter (where r.result in ('won','lost'))::int as picks_settled,
      count(*) filter (where r.result = 'won')::int as correct,
      (count(*) filter (where r.result = 'won')*3
       + count(*) filter (where r.result = 'won' and p.reference_odds >= 2.50))::int as points,
      0 as exact
    from l
    join league_members m on m.league_id = l.id and m.left_at is null
    left join predictions p on p.user_id = m.user_id and p.created_at >= l.starts_at
      and (l.ends_at is null or p.created_at <= l.ends_at)
      and (p_from is null or (p.created_at at time zone 'Africa/Johannesburg')::date >= p_from)
      and (p_to is null or (p.created_at at time zone 'Africa/Johannesburg')::date < p_to)
    left join fixtures f on f.id = p.fixture_id and p.created_at < f.kickoff_at
      and (l.competitions is null or f.competition = any(l.competitions))
    left join prediction_results r on r.prediction_id = p.id and f.id is not null
    where l.scoring_mode = 'markets'
    group by m.user_id
  ),
  sc as (
    select c.user_id, c.settled as picks_settled, (c.exact + c.goal_diff + c.result_only) as correct,
           c.points, c.exact
      from l, private.league_score_counts(p_league, p_from, p_to) c
     where l.scoring_mode = 'score'
  ),
  base as (select * from mk union all select * from sc)
  select b.user_id, pr.username::text, pr.avatar_url, b.picks_settled, b.correct, b.points,
    case when b.picks_settled > 0 then round(100.0*b.correct/b.picks_settled,1) else 0 end,
    b.picks_settled >= 3
  from base b join profiles pr on pr.id = b.user_id
  order by (b.picks_settled >= 3) desc, b.points desc, b.exact desc,
    case when (select scoring_mode from l) = 'score' then b.correct::numeric
         when b.picks_settled > 0 then b.correct::numeric/b.picks_settled else 0 end desc;
$$;

-- Members only: exact / goal-difference / result-only counts for the standings table of a score league.
create or replace function public.league_score_breakdown(p_league uuid, p_week date default null)
returns table (user_id uuid, exact int, goal_diff int, result_only int)
language sql stable security definer set search_path = public as $$
  select c.user_id, c.exact, c.goal_diff, c.result_only
    from private.league_score_counts(p_league, p_week, case when p_week is null then null else p_week + 7 end) c
   where public.is_league_member(p_league);
$$;

-- ---------------------------------------------------------------- creating and switching
drop function if exists public.create_league(text, text, text[]);
create function public.create_league(p_name text, p_season text default 'ongoing', p_competitions text[] default null,
                                     p_scoring_mode text default 'markets')
returns leagues language plpgsql security definer set search_path to 'public' as $$
declare me profiles; l leagues; base text; v_comps text[] := p_competitions; v_mode text := coalesce(p_scoring_mode, 'markets');
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if me.is_ai_participant then raise exception 'AI profiles cannot create leagues'; end if;
  if not coalesce(me.is_18_attested,false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(me.responsible_play_locked,false) then raise exception 'Your account is on a break'; end if;
  if v_mode not in ('markets', 'score') then raise exception 'Unknown scoring mode'; end if;
  if v_mode = 'score' then
    if not public.score_mode_open() then raise exception 'Simple score opens on 8 January 2027'; end if;
    v_comps := private.score_mode_competitions(p_competitions);
    if v_comps is null then raise exception 'Choose 1 to 3 competitions'; end if;
  end if;
  if (select count(*) from league_members m join leagues g on g.id=m.league_id
      where m.user_id = me.id and m.left_at is null and g.archived_at is null and g.public_key is null) >= 3 then
    raise exception 'You can be in up to 3 leagues';
  end if;
  base := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  insert into leagues(name, slug, owner_id, invite_code, season_key, competitions, scoring_mode)
    values (trim(p_name), base || '-' || substr(md5(random()::text),1,4), me.id, gen_invite_code(), p_season, v_comps, v_mode)
    returning * into l;
  insert into league_members(league_id, user_id, role) values (l.id, me.id, 'captain');
  return l;
end $$;
revoke all on function public.create_league(text, text, text[], text) from public, anon;
grant execute on function public.create_league(text, text, text[], text) to authenticated;

-- Captain only, and only before the league's first counted match kicks off (decision 2).
create or replace function public.set_league_scoring_mode(p_league uuid, p_mode text, p_competitions text[] default null)
returns leagues language plpgsql security definer set search_path = public as $$
declare l leagues; v_comps text[];
begin
  select * into l from leagues where id = p_league and archived_at is null;
  if l.id is null then raise exception 'League not found'; end if;
  if auth.uid() is null or l.owner_id <> auth.uid() or l.public_key is not null then
    raise exception 'Only the captain can change scoring';
  end if;
  if p_mode not in ('markets', 'score') then raise exception 'Unknown scoring mode'; end if;
  if p_mode = 'score' then
    if not public.score_mode_open() then raise exception 'Simple score opens on 8 January 2027'; end if;
    v_comps := private.score_mode_competitions(coalesce(p_competitions, l.competitions));
    if v_comps is null then raise exception 'Choose 1 to 3 competitions'; end if;
  else
    v_comps := l.competitions;
  end if;
  if p_mode = l.scoring_mode and v_comps is not distinct from l.competitions then return l; end if;
  if exists (select 1 from fixtures f
              where f.kickoff_at >= l.starts_at and f.kickoff_at <= now()
                and (l.ends_at is null or f.kickoff_at <= l.ends_at)
                and (l.competitions is null or f.competition = any(l.competitions))) then
    raise exception 'Scoring is locked after the first match';
  end if;
  update leagues set scoring_mode = p_mode, competitions = v_comps where id = l.id returning * into l;
  return l;
end $$;
revoke all on function public.set_league_scoring_mode(uuid, text, text[]) from public, anon;
grant execute on function public.set_league_scoring_mode(uuid, text, text[]) to authenticated;

-- ---------------------------------------------------------------- saving guesses
create or replace function public.save_score_pick(p_fixture uuid, p_home int, p_away int)
returns boolean language plpgsql security definer set search_path = public as $$
declare me profiles; f fixtures; v_edited boolean;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if me.is_ai_participant then raise exception 'AI profiles cannot play leagues'; end if;
  if not coalesce(me.is_18_attested,false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(me.responsible_play_locked,false) then raise exception 'Your account is on a break'; end if;
  if p_home is null or p_away is null or p_home not between 0 and 9 or p_away not between 0 and 9 then
    raise exception 'Goals must be 0 to 9';
  end if;
  select * into f from fixtures where id = p_fixture;
  if f.id is null then raise exception 'Match not found'; end if;
  if f.status <> 'scheduled' or now() >= f.kickoff_at then raise exception 'This match has kicked off'; end if;
  if not exists (
    select 1 from league_members m join leagues l on l.id = m.league_id
     where m.user_id = me.id and m.left_at is null and l.archived_at is null and l.scoring_mode = 'score'
       and f.kickoff_at >= l.starts_at and (l.ends_at is null or f.kickoff_at <= l.ends_at)
       and (l.competitions is null or f.competition = any(l.competitions))) then
    raise exception 'No Simple score league covers this match';
  end if;
  insert into league_score_picks (user_id, fixture_id, home_goals, away_goals)
    values (me.id, f.id, p_home, p_away)
  on conflict (user_id, fixture_id) do update
    set home_goals = excluded.home_goals, away_goals = excluded.away_goals, updated_at = now()
  returning (xmax <> 0) into v_edited;
  return v_edited;
end $$;

create or replace function public.clear_score_pick(p_fixture uuid)
returns void language plpgsql security definer set search_path = public as $$
declare f fixtures;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into f from fixtures where id = p_fixture;
  if f.id is null then raise exception 'Match not found'; end if;
  if f.status <> 'scheduled' or now() >= f.kickoff_at then raise exception 'This match has kicked off'; end if;
  delete from league_score_picks where user_id = auth.uid() and fixture_id = f.id;
end $$;
revoke all on function public.save_score_pick(uuid, int, int), public.clear_score_pick(uuid) from public, anon;
grant execute on function public.save_score_pick(uuid, int, int), public.clear_score_pick(uuid) to authenticated;

-- ---------------------------------------------------------------- reading guesses
-- Members only: one SAST week (Mon to Sun, by kick-off) of the league's matches with the caller's own guess.
create or replace function public.league_score_fixtures(p_league uuid, p_week date default null)
returns table (fixture_id uuid, competition text, home text, away text, kickoff_at timestamptz, status text,
               home_score int, away_score int, my_home int, my_away int, my_points int, counted boolean)
language sql stable security definer set search_path = public as $$
  with l as (select * from leagues where id = p_league and scoring_mode = 'score' and public.is_league_member(p_league)),
  wk as (select coalesce(p_week, (date_trunc('week', now() at time zone 'Africa/Johannesburg'))::date) as w)
  select f.id, f.competition, f.home, f.away, f.kickoff_at, f.status, f.home_score, f.away_score,
         sp.home_goals::int, sp.away_goals::int,
         case when sp.updated_at < f.kickoff_at and f.status = 'finished'
              then public.score_pick_points(sp.home_goals, sp.away_goals, f.home_score, f.away_score) end,
         coalesce(sp.updated_at < f.kickoff_at, false)
    from l cross join wk
    join fixtures f on (l.competitions is null or f.competition = any(l.competitions))
     and f.kickoff_at >= l.starts_at and (l.ends_at is null or f.kickoff_at <= l.ends_at)
     and (f.kickoff_at at time zone 'Africa/Johannesburg')::date >= wk.w
     and (f.kickoff_at at time zone 'Africa/Johannesburg')::date < wk.w + 7
    left join league_score_picks sp on sp.fixture_id = f.id and sp.user_id = auth.uid()
   order by f.kickoff_at, f.home;
$$;

-- Members only, and only for matches that have kicked off: every member's counted guess in one week.
create or replace function public.league_fixture_scores(p_league uuid, p_week date default null)
returns table (fixture_id uuid, user_id uuid, username text, home_goals int, away_goals int, points int)
language sql stable security definer set search_path = public as $$
  with l as (select * from leagues where id = p_league and scoring_mode = 'score' and public.is_league_member(p_league)),
  wk as (select coalesce(p_week, (date_trunc('week', now() at time zone 'Africa/Johannesburg'))::date) as w)
  select f.id, m.user_id, pr.username::text, sp.home_goals::int, sp.away_goals::int,
         case when f.status = 'finished'
              then public.score_pick_points(sp.home_goals, sp.away_goals, f.home_score, f.away_score) end
    from l cross join wk
    join fixtures f on (l.competitions is null or f.competition = any(l.competitions))
     and f.kickoff_at >= l.starts_at and (l.ends_at is null or f.kickoff_at <= l.ends_at)
     and f.kickoff_at <= now()
     and (f.kickoff_at at time zone 'Africa/Johannesburg')::date >= wk.w
     and (f.kickoff_at at time zone 'Africa/Johannesburg')::date < wk.w + 7
    join league_members m on m.league_id = l.id and m.left_at is null
    join league_score_picks sp on sp.fixture_id = f.id and sp.user_id = m.user_id and sp.updated_at < f.kickoff_at
    join profiles pr on pr.id = m.user_id
   order by f.kickoff_at, pr.username;
$$;

-- The caller's Simple score leagues that cover one match, with their own guess (match page box).
create or replace function public.score_pick_context(p_fixture uuid)
returns table (league_id uuid, league_name text, my_home int, my_away int)
language sql stable security definer set search_path = public as $$
  select l.id, l.name, sp.home_goals::int, sp.away_goals::int
    from fixtures f
    join league_members m on m.user_id = auth.uid() and m.left_at is null
    join leagues l on l.id = m.league_id and l.archived_at is null and l.scoring_mode = 'score'
     and f.kickoff_at >= l.starts_at and (l.ends_at is null or f.kickoff_at <= l.ends_at)
     and (l.competitions is null or f.competition = any(l.competitions))
    left join league_score_picks sp on sp.fixture_id = f.id and sp.user_id = auth.uid()
   where f.id = p_fixture
   order by l.created_at;
$$;

-- The caller's Simple score leagues with matches in the next 48 hours that have no guess yet (home snapshot).
create or replace function public.score_picks_due()
returns table (league_id uuid, league_name text, missing int)
language sql stable security definer set search_path = public as $$
  select l.id, l.name, count(*)::int
    from league_members m
    join leagues l on l.id = m.league_id and l.archived_at is null and l.scoring_mode = 'score'
    join fixtures f on f.status = 'scheduled' and f.kickoff_at > now() and f.kickoff_at <= now() + interval '48 hours'
     and f.kickoff_at >= l.starts_at and (l.ends_at is null or f.kickoff_at <= l.ends_at)
     and (l.competitions is null or f.competition = any(l.competitions))
   where m.user_id = auth.uid() and m.left_at is null
     and not exists (select 1 from league_score_picks sp where sp.user_id = m.user_id and sp.fixture_id = f.id)
   group by l.id, l.name, l.created_at
   order by l.created_at;
$$;

revoke all on function public.league_score_breakdown(uuid, date), public.league_score_fixtures(uuid, date),
  public.league_fixture_scores(uuid, date), public.score_pick_context(uuid), public.score_picks_due()
  from public, anon;
grant execute on function public.league_score_breakdown(uuid, date), public.league_score_fixtures(uuid, date),
  public.league_fixture_scores(uuid, date), public.score_pick_context(uuid), public.score_picks_due(),
  public.score_mode_open(), public.score_pick_points(int, int, int, int)
  to authenticated;

-- ---------------------------------------------------------------- weekly bonuses
-- Unchanged except the winner tie-break: score leagues break ties on exact scores instead of accuracy.
create or replace function public.award_league_weekly_bonuses(p_week date default null)
returns integer language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_week date; v_boost integer; v_league record; v_row record; v_ranked integer;
  v_top_points integer; v_top_tb numeric; v_awards integer := 0;
begin
  v_week := coalesce(p_week,
    (date_trunc('week', now() at time zone 'Africa/Johannesburg') - interval '7 days')::date);
  v_boost := case when v_week between date '2026-12-14' and date '2026-12-28' then 2 else 1 end;
  for v_league in
    select id, scoring_mode from leagues
    where archived_at is null and starts_at < (v_week + 7)::timestamptz
      and not exists (select 1 from league_bonus_runs b where b.league_id = leagues.id and b.week_start = v_week)
  loop
    select count(*) into v_ranked
    from league_scores_core(v_league.id, v_week) s
    join profiles pr on pr.id = s.user_id
    where s.ranked and not pr.is_ai_participant and not pr.is_banned;
    insert into league_bonus_runs (league_id, week_start, ranked_members, qualified, boost)
    values (v_league.id, v_week, v_ranked, v_ranked >= 4, v_boost);
    continue when v_ranked < 4;
    select s.points,
           case when v_league.scoring_mode = 'score' then coalesce(c.exact, 0)::numeric else s.accuracy end
      into v_top_points, v_top_tb
    from league_scores_core(v_league.id, v_week) s
    join profiles pr on pr.id = s.user_id
    left join private.league_score_counts(v_league.id, v_week, v_week + 7) c on c.user_id = s.user_id
    where s.ranked and not pr.is_ai_participant and pr.role is distinct from 'admin' and not pr.is_banned
    order by s.points desc,
             case when v_league.scoring_mode = 'score' then coalesce(c.exact, 0)::numeric else s.accuracy end desc
    limit 1;
    for v_row in
      select s.user_id, s.points,
             case when v_league.scoring_mode = 'score' then coalesce(c.exact, 0)::numeric else s.accuracy end as tb
      from league_scores_core(v_league.id, v_week) s
      join profiles pr on pr.id = s.user_id
      left join private.league_score_counts(v_league.id, v_week, v_week + 7) c on c.user_id = s.user_id
      where s.ranked and not pr.is_ai_participant and pr.role is distinct from 'admin' and not pr.is_banned
    loop
      if public.award_points(v_row.user_id, 'league_active', v_league.id::text || ':' || v_week::text, 5 * v_boost) > 0 then
        v_awards := v_awards + 1;
      end if;
      if v_top_points > 0 and v_row.points = v_top_points and v_row.tb = v_top_tb then
        if public.award_points(v_row.user_id, 'league_week_win', v_league.id::text || ':' || v_week::text, 25 * v_boost) > 0 then
          v_awards := v_awards + 1;
        end if;
      end if;
    end loop;
  end loop;
  return v_awards;
end $$;

-- ---------------------------------------------------------------- admin and measurement
drop function if exists public.admin_leagues_list();
create function public.admin_leagues_list()
returns table(id uuid, name text, invite_code text, season_key text, captain text, members integer,
              created_at timestamptz, archived_at timestamptz, ranked_last_week integer, scoring_mode text,
              score_picks_7d integer)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select l.id, l.name, l.invite_code, l.season_key, pr.username::text,
    (select count(*)::int from league_members m where m.league_id = l.id and m.left_at is null),
    l.created_at, l.archived_at,
    (select b.ranked_members from league_bonus_runs b where b.league_id = l.id order by b.week_start desc limit 1),
    l.scoring_mode,
    case when l.scoring_mode = 'score' then
      (select count(*)::int from league_score_picks sp
         join league_members m on m.user_id = sp.user_id and m.league_id = l.id and m.left_at is null
         join fixtures f on f.id = sp.fixture_id
        where sp.created_at > now() - interval '7 days'
          and (l.competitions is null or f.competition = any(l.competitions))) end
  from leagues l left join profiles pr on pr.id = l.owner_id
  order by l.created_at desc limit 300;
end $$;
revoke all on function public.admin_leagues_list() from public, anon;
grant execute on function public.admin_leagues_list() to authenticated;

create or replace function public.admin_growth_metrics()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_week date := (date_trunc('week', now() at time zone 'Africa/Johannesburg'))::date;
  v_prev date := (date_trunc('week', now() at time zone 'Africa/Johannesburg') - interval '7 days')::date;
  r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'members', (select count(*) from profiles where role <> 'admin' and not coalesce(is_ai_participant,false) and not is_banned),
    'wap_last_week', (select count(*) from (select p.user_id from predictions p join profiles pr on pr.id = p.user_id
        where pr.role <> 'admin' and not coalesce(pr.is_ai_participant,false)
          and (p.created_at at time zone 'Africa/Johannesburg')::date >= v_prev
          and (p.created_at at time zone 'Africa/Johannesburg')::date < v_prev + 7
        group by p.user_id having count(*) >= 3) w),
    'wap_this_week', (select count(*) from (select p.user_id from predictions p join profiles pr on pr.id = p.user_id
        where pr.role <> 'admin' and not coalesce(pr.is_ai_participant,false)
          and (p.created_at at time zone 'Africa/Johannesburg')::date >= v_week
        group by p.user_id having count(*) >= 3) w),
    'wap_last_week_incl_scores', (select count(*) from (select a.user_id from (
          select p.user_id, p.created_at from predictions p
          union all select s.user_id, s.created_at from league_score_picks s) a
        join profiles pr on pr.id = a.user_id
        where pr.role <> 'admin' and not coalesce(pr.is_ai_participant,false)
          and (a.created_at at time zone 'Africa/Johannesburg')::date >= v_prev
          and (a.created_at at time zone 'Africa/Johannesburg')::date < v_prev + 7
        group by a.user_id having count(*) >= 3) w),
    'wap_this_week_incl_scores', (select count(*) from (select a.user_id from (
          select p.user_id, p.created_at from predictions p
          union all select s.user_id, s.created_at from league_score_picks s) a
        join profiles pr on pr.id = a.user_id
        where pr.role <> 'admin' and not coalesce(pr.is_ai_participant,false)
          and (a.created_at at time zone 'Africa/Johannesburg')::date >= v_week
        group by a.user_id having count(*) >= 3) w),
    'leagues_created', (select count(*) from leagues),
    'leagues_active', (select count(*) from leagues where archived_at is null),
    'leagues_score_mode', (select count(*) from leagues where archived_at is null and scoring_mode = 'score'),
    'score_picks_7d', (select count(*) from league_score_picks where created_at > now() - interval '7 days'),
    'score_pickers_7d', (select count(distinct user_id) from league_score_picks where created_at > now() - interval '7 days'),
    'league_members', (select count(distinct user_id) from league_members m join leagues l on l.id = m.league_id
        where m.left_at is null and l.archived_at is null),
    'qualified_leagues', (select count(*) from (select l.id from leagues l join league_members m on m.league_id = l.id and m.left_at is null
        where l.archived_at is null group by l.id having count(*) >= 4) q),
    'size_1_3', (select count(*) from (select l.id from leagues l join league_members m on m.league_id = l.id and m.left_at is null where l.archived_at is null group by l.id having count(*) between 1 and 3) q),
    'size_4_7', (select count(*) from (select l.id from leagues l join league_members m on m.league_id = l.id and m.left_at is null where l.archived_at is null group by l.id having count(*) between 4 and 7) q),
    'size_8_14', (select count(*) from (select l.id from leagues l join league_members m on m.league_id = l.id and m.left_at is null where l.archived_at is null group by l.id having count(*) between 8 and 14) q),
    'size_15_plus', (select count(*) from (select l.id from leagues l join league_members m on m.league_id = l.id and m.left_at is null where l.archived_at is null group by l.id having count(*) >= 15) q),
    'joins_7d', (select count(*) from league_join_events where joined_at >= now() - interval '7 days'),
    'joins_30d', (select count(*) from league_join_events where joined_at >= now() - interval '30 days'),
    'invite_joins_30d', (select count(*) from league_join_events where via = 'invite_link' and joined_at >= now() - interval '30 days'),
    'bonus_awards_last_run', (select coalesce(sum(1),0) from league_bonus_runs where week_start = v_prev and qualified)
  ) into r;
  return r;
end $$;

-- Score guesses per human per Mon-Sun SAST week (a guess belongs to the week it was first made).
create or replace view private.m_score_pick_weeks as
  select s.user_id,
         (date_trunc('week', s.created_at at time zone 'Africa/Johannesburg'))::date as wk,
         count(*)::int as picks
    from public.league_score_picks s
    join private.m_humans h on h.user_id = s.user_id
   group by 1, 2;
revoke all on private.m_score_pick_weeks from public, anon, authenticated;

-- North Star: adds 'wap_incl_score_picks' (public picks + Simple score guesses >= 3 in the week) next to 'wap'
-- (public picks only), so the 13 March gate can be read both ways (decision 4). Everything else is unchanged.
create or replace function private.north_star_payload(p_weeks integer default 8)
returns jsonb language plpgsql stable security definer set search_path to 'public', 'private', 'pg_temp' as $function$
declare
  v_weeks int := greatest(1, least(coalesce(p_weeks, 8), 26));
  v_cur date := (date_trunc('week', now() at time zone 'Africa/Johannesburg'))::date;
  v_weekly jsonb; v_cohorts jsonb; v_act jsonb; v_ret jsonb; v_base jsonb;
begin
  with wk as (select generate_series(v_cur - (v_weeks - 1) * 7, v_cur, interval '7 days')::date as w),
  wap as (select user_id, wk from private.m_pick_weeks where picks >= 3),
  wap_all as (select user_id, wk from (
      select user_id, wk, picks from private.m_pick_weeks
      union all select user_id, wk, picks from private.m_score_pick_weeks) a
    group by user_id, wk having sum(picks) >= 3),
  first_wap as (select user_id, min(wk) as fw from wap group by 1),
  rows_ as (
    select wk.w,
      (select count(*) from wap a where a.wk = wk.w) as wap,
      (select count(*) from wap_all a where a.wk = wk.w) as wap_all_n,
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
      'week_start', w, 'complete', (w < v_cur), 'wap', wap, 'wap_incl_score_picks', wap_all_n, 'pickers', pickers,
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
      'signups_started_unfinished', (select count(*) from auth.users u where not coalesce(u.is_anonymous, false) and not exists (select 1 from public.profiles p where p.id = u.id)),
      'signups_unfinished_older_than_1d', (select count(*) from auth.users u where not coalesce(u.is_anonymous, false) and u.created_at < now() - interval '1 day' and not exists (select 1 from public.profiles p where p.id = u.id))
    ) into v_base;

  return jsonb_build_object(
    'generated_at', now(), 'current_week_start', v_cur, 'gate_date', date '2027-03-13',
    'weekly', v_weekly, 'cohorts', v_cohorts, 'retention', v_ret, 'activation', v_act, 'baseline', v_base);
end $function$;

-- ---------------------------------------------------------------- POPIA: the member's own data export
create or replace function private.export_my_data()
returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v_uid uuid := auth.uid();
  v_clicks jsonb := null;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if to_regclass('public.affiliate_clicks') is not null then
    execute 'select coalesce(jsonb_agg(to_jsonb(c)), ''[]''::jsonb) from public.affiliate_clicks c where c.user_id = $1'
      into v_clicks using v_uid;
  end if;

  return jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) - 'role' from public.profiles p where p.id = v_uid),
    'consents', coalesce((select jsonb_agg(to_jsonb(c) order by c.seq) from public.consent_records c where c.user_id = v_uid), '[]'::jsonb),
    'predictions', coalesce((select jsonb_agg(to_jsonb(pr) order by pr.seq) from public.predictions pr where pr.user_id = v_uid), '[]'::jsonb),
    'league_score_picks', coalesce((select jsonb_agg(jsonb_build_object('fixture_id', s.fixture_id, 'home_goals', s.home_goals,
        'away_goals', s.away_goals, 'created_at', s.created_at, 'updated_at', s.updated_at) order by s.created_at)
      from public.league_score_picks s where s.user_id = v_uid), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at) from public.reports r where r.reporter_id = v_uid), '[]'::jsonb),
    'affiliate_clicks', v_clicks,
    'following', coalesce((select jsonb_agg(jsonb_build_object('member', pp.username, 'since', f.created_at) order by f.created_at)
      from public.member_follows f join public.profiles pp on pp.id = f.followee_id where f.follower_id = v_uid), '[]'::jsonb)
  );
end;
$function$;

-- ---------------------------------------------------------------- legal notices (Terms and Privacy updated in this PR)
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-19-simple-score', now(), '/terms'),
  ('privacy', '2026-12-19-simple-score', now(), '/privacy')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Mini-Leagues: Simple score mode',
  'Optional league scoring: guess the score of each match (3 exact, 2 result and goal difference, 1 result). League-only, never on the public record. Opens to members Fri 8 Jan 2027 07:00 SAST. Migration 20261219150000_mini_leagues_score_mode.sql; Terms and Privacy 2026-12-19-simple-score.',
  'Platform', 'in_progress', 'high', 80, 1302
where not exists (select 1 from public.platform_implementation_tasks where title = 'Mini-Leagues: Simple score mode');
