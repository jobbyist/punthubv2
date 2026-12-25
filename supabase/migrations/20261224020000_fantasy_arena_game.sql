-- Fantasy Arena: soccer game loop for early access (owner, 23 Dec 2026).
-- Invented clubs and players only. A whole match is one JSON value on its fixture, and rounds move forward when a
-- member opens the Arena, so there is no scheduled job and nothing runs while nobody is playing.
-- Replaces 20261221120000_fantasy_arena_fictional_universe.sql, which was never applied (it does not parse and its
-- clubs are not the owner's).

create table if not exists public.fantasy_clubs (
  slug text primary key,
  name text not null,
  short_code text not null,
  city text not null,
  color text not null,
  color_2 text not null,
  sort_order smallint not null default 0
);

create table if not exists public.fantasy_players (
  slug text primary key,
  club text not null references public.fantasy_clubs(slug),
  name text not null,
  position text not null check (position in ('GK', 'DEF', 'MID', 'FWD')),
  rating smallint not null check (rating between 40 and 99),
  price smallint not null check (price between 1 and 60),
  shirt smallint not null,
  portrait text,
  active boolean not null default true
);
create index if not exists fantasy_players_club_idx on public.fantasy_players(club);

create table if not exists public.fantasy_rounds (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('league', 'sprint', 'cup')),
  season smallint,
  number integer not null,
  locks_at timestamptz not null,
  match_seconds integer not null check (match_seconds between 60 and 7200),
  status text not null default 'open' check (status in ('open', 'locked', 'final')),
  player_points jsonb,
  final_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'league') = (season is not null))
);
create unique index if not exists fantasy_rounds_league_key on public.fantasy_rounds(season, number) where kind = 'league';
create unique index if not exists fantasy_rounds_sprint_key on public.fantasy_rounds(locks_at) where kind = 'sprint';
create index if not exists fantasy_rounds_active_idx on public.fantasy_rounds(locks_at) where status <> 'final';

create table if not exists public.fantasy_fixtures (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.fantasy_rounds(id) on delete cascade,
  home text not null references public.fantasy_clubs(slug),
  away text not null references public.fantasy_clubs(slug),
  seed text not null default md5(gen_random_uuid()::text || gen_random_uuid()::text),
  home_score smallint,
  away_score smallint,
  events jsonb,
  engine text,
  simulated_at timestamptz,
  check (home <> away),
  unique (round_id, home)
);
create index if not exists fantasy_fixtures_home_idx on public.fantasy_fixtures(home);
create index if not exists fantasy_fixtures_away_idx on public.fantasy_fixtures(away);

/* A member's five. It plays every league round until they change it. */
create table if not exists public.fantasy_squads (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  players text[] not null check (cardinality(players) = 5),
  captain text not null,
  updated_at timestamptz not null default now()
);

/* The five that played one round. House squads (user_id null) are run by the Arena and always labelled as such. */
create table if not exists public.fantasy_entries (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.fantasy_rounds(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  house text,
  players text[] not null check (cardinality(players) = 5),
  captain text not null,
  points smallint,
  rank integer,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (house is null)),
  unique (round_id, user_id),
  unique (round_id, house)
);
create index if not exists fantasy_entries_user_idx on public.fantasy_entries(user_id, round_id);

alter table public.fantasy_clubs enable row level security;
alter table public.fantasy_players enable row level security;
alter table public.fantasy_rounds enable row level security;
alter table public.fantasy_fixtures enable row level security;
alter table public.fantasy_squads enable row level security;
alter table public.fantasy_entries enable row level security;
-- Members never touch these tables: reads and writes go through the functions below, which check access and hide
-- seeds, results that have not played out yet and other members' squads before the lock.
revoke all on public.fantasy_clubs, public.fantasy_players, public.fantasy_rounds, public.fantasy_fixtures,
  public.fantasy_squads, public.fantasy_entries from anon, authenticated;
create policy fantasy_clubs_play on public.fantasy_clubs for select to authenticated using (private.fantasy_can_play((select auth.uid())));
create policy fantasy_players_play on public.fantasy_players for select to authenticated using (private.fantasy_can_play((select auth.uid())));
create policy fantasy_rounds_admin on public.fantasy_rounds for select to authenticated using ((select private.is_admin()));
create policy fantasy_fixtures_admin on public.fantasy_fixtures for select to authenticated using ((select private.is_admin()));
create policy fantasy_squads_own on public.fantasy_squads for select to authenticated using (user_id = (select auth.uid()) and private.fantasy_can_play((select auth.uid())));
create policy fantasy_entries_own on public.fantasy_entries for select to authenticated using (user_id = (select auth.uid()) and private.fantasy_can_play((select auth.uid())));

insert into public.fantasy_clubs (slug, name, short_code, city, color, color_2, sort_order) values
  ('soweto-sparks', 'Soweto Sparks', 'SOW', 'Soweto', '#B3261E', '#F5B942', 1),
  ('cape-tide', 'Cape Tide', 'CPT', 'Cape Town', '#1B6078', '#7FC7DD', 2),
  ('durban-surge', 'Durban Surge', 'DUR', 'Durban', '#13808A', '#F08A3C', 3),
  ('pretoria-union', 'Pretoria Union', 'PTA', 'Pretoria', '#23479B', '#E0B354', 4),
  ('gqeberha-gulls', 'Gqeberha Gulls', 'GQE', 'Gqeberha', '#2F5D73', '#C6E84A', 5),
  ('polokwane-peaks', 'Polokwane Peaks', 'POL', 'Polokwane', '#1F6B3A', '#E2B04A', 6)
on conflict (slug) do nothing;

-- Price is a virtual budget number, never money: 10 at a rating of 62, up to 30 at 90.
insert into public.fantasy_players (slug, club, name, position, rating, price, shirt, portrait)
select v.slug, v.club, v.name, v.pos, v.rating, round(10 + (v.rating - 62) * 0.7)::smallint, v.shirt, v.portrait
  from (values
  ('ntombela', 'soweto-sparks', 'Z. Ntombela', 'GK', 72, 1, null),
  ('sibanyoni', 'soweto-sparks', 'M. Sibanyoni', 'DEF', 76, 2, null),
  ('tladi', 'soweto-sparks', 'K. Tladi', 'DEF', 69, 3, null),
  ('adonis', 'soweto-sparks', 'J. Adonis', 'DEF', 66, 4, null),
  ('mathunjwa', 'soweto-sparks', 'P. Mathunjwa', 'DEF', 73, 5, null),
  ('radebe', 'soweto-sparks', 'T. Radebe', 'MID', 90, 10, 'radebe'),
  ('ngcamu', 'soweto-sparks', 'B. Ngcamu', 'MID', 74, 8, null),
  ('lephoto', 'soweto-sparks', 'O. Lephoto', 'MID', 67, 6, null),
  ('magwaza', 'soweto-sparks', 'D. Magwaza', 'FWD', 79, 9, null),
  ('thipe', 'soweto-sparks', 'S. Thipe', 'FWD', 71, 11, null),
  ('zondi', 'soweto-sparks', 'W. Zondi', 'FWD', 65, 7, null),
  ('jaftha', 'cape-tide', 'L. Jaftha', 'GK', 75, 1, null),
  ('cloete', 'cape-tide', 'R. Cloete', 'DEF', 74, 2, null),
  ('gqola', 'cape-tide', 'N. Gqola', 'DEF', 71, 3, null),
  ('fortuin', 'cape-tide', 'T. Fortuin', 'DEF', 78, 4, null),
  ('hendriks', 'cape-tide', 'A. Hendriks', 'DEF', 64, 5, null),
  ('plaatjies', 'cape-tide', 'E. Plaatjies', 'MID', 80, 8, null),
  ('dyantyi', 'cape-tide', 'M. Dyantyi', 'MID', 72, 6, null),
  ('september', 'cape-tide', 'C. September', 'MID', 66, 7, null),
  ('vanwyk', 'cape-tide', 'K. Van Wyk', 'FWD', 88, 9, 'vanwyk'),
  ('booysen', 'cape-tide', 'Y. Booysen', 'FWD', 73, 11, null),
  ('mfeketo', 'cape-tide', 'L. Mfeketo', 'FWD', 68, 10, null),
  ('chetty', 'durban-surge', 'V. Chetty', 'GK', 70, 1, null),
  ('naidoo', 'durban-surge', 'A. Naidoo', 'DEF', 87, 4, 'naidoo'),
  ('mthiyane', 'durban-surge', 'S. Mthiyane', 'DEF', 72, 2, null),
  ('reddy', 'durban-surge', 'H. Reddy', 'DEF', 67, 3, null),
  ('cele', 'durban-surge', 'B. Cele', 'DEF', 75, 5, null),
  ('govender', 'durban-surge', 'K. Govender', 'MID', 78, 8, null),
  ('gumede', 'durban-surge', 'N. Gumede', 'MID', 73, 6, null),
  ('hadebe', 'durban-surge', 'L. Hadebe', 'MID', 65, 7, null),
  ('moodley', 'durban-surge', 'P. Moodley', 'FWD', 77, 9, null),
  ('luthuli', 'durban-surge', 'X. Luthuli', 'FWD', 74, 11, null),
  ('shange', 'durban-surge', 'D. Shange', 'FWD', 66, 10, null),
  ('kruger', 'pretoria-union', 'F. Kruger', 'GK', 77, 1, null),
  ('steyn', 'pretoria-union', 'J. Steyn', 'DEF', 75, 2, null),
  ('mahlatsi', 'pretoria-union', 'M. Mahlatsi', 'DEF', 77, 3, null),
  ('pretorius', 'pretoria-union', 'C. Pretorius', 'DEF', 68, 4, null),
  ('selepe', 'pretoria-union', 'O. Selepe', 'DEF', 65, 5, null),
  ('mahlaba', 'pretoria-union', 'L. Mahlaba', 'MID', 89, 8, 'mahlaba'),
  ('nel', 'pretoria-union', 'R. Nel', 'MID', 71, 6, null),
  ('tlhabi', 'pretoria-union', 'K. Tlhabi', 'MID', 68, 7, null),
  ('mnisi', 'pretoria-union', 'S. Mnisi', 'FWD', 76, 9, null),
  ('fourie', 'pretoria-union', 'G. Fourie', 'FWD', 70, 11, null),
  ('lekota', 'pretoria-union', 'P. Lekota', 'FWD', 67, 10, null),
  ('botha', 'gqeberha-gulls', 'R. Botha', 'GK', 88, 1, 'botha'),
  ('mabandla', 'gqeberha-gulls', 'L. Mabandla', 'DEF', 74, 2, null),
  ('jacobs', 'gqeberha-gulls', 'D. Jacobs', 'DEF', 70, 3, null),
  ('nqweni', 'gqeberha-gulls', 'S. Nqweni', 'DEF', 77, 4, null),
  ('potgieter', 'gqeberha-gulls', 'C. Potgieter', 'DEF', 66, 5, null),
  ('goliath', 'gqeberha-gulls', 'A. Goliath', 'MID', 79, 8, null),
  ('mgijima', 'gqeberha-gulls', 'V. Mgijima', 'MID', 73, 6, null),
  ('ferreira', 'gqeberha-gulls', 'T. Ferreira', 'MID', 67, 7, null),
  ('sandi', 'gqeberha-gulls', 'Q. Sandi', 'FWD', 78, 9, null),
  ('swartbooi', 'gqeberha-gulls', 'B. Swartbooi', 'FWD', 72, 11, null),
  ('mbekeni', 'gqeberha-gulls', 'I. Mbekeni', 'FWD', 64, 10, null),
  ('moloto', 'polokwane-peaks', 'T. Moloto', 'GK', 68, 1, null),
  ('mabotja', 'polokwane-peaks', 'K. Mabotja', 'DEF', 73, 2, null),
  ('phaahla', 'polokwane-peaks', 'N. Phaahla', 'DEF', 79, 3, null),
  ('vermaak', 'polokwane-peaks', 'J. Vermaak', 'DEF', 69, 4, null),
  ('rikhotso', 'polokwane-peaks', 'S. Rikhotso', 'DEF', 65, 5, null),
  ('sekgobela', 'polokwane-peaks', 'M. Sekgobela', 'MID', 77, 8, null),
  ('machaka', 'polokwane-peaks', 'D. Machaka', 'MID', 70, 6, null),
  ('tshivhase', 'polokwane-peaks', 'E. Tshivhase', 'MID', 74, 7, null),
  ('mokoena', 'polokwane-peaks', 'S. Mokoena', 'FWD', 88, 9, 'mokoena'),
  ('mashile', 'polokwane-peaks', 'R. Mashile', 'FWD', 72, 11, null),
  ('ngobeni', 'polokwane-peaks', 'L. Ngobeni', 'FWD', 69, 10, null)
  ) as v(slug, club, name, pos, rating, shirt, portrait)
on conflict (slug) do nothing;

/** Five active players, one keeper, at most two from one club, within 100, captain among them. Mirrors squadProblem(). */
create or replace function private.fantasy_check_squad(p_players text[], p_captain text)
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v record;
begin
  select count(*) n, count(*) filter (where position = 'GK') keepers, coalesce(sum(price), 0) cost into v
    from public.fantasy_players where slug = any (p_players) and active;
  if coalesce(cardinality(p_players), 0) <> 5 or v.n <> 5 then raise exception 'squad_size'; end if;
  if v.keepers <> 1 then raise exception 'squad_keeper'; end if;
  if exists (select 1 from public.fantasy_players where slug = any (p_players) group by club having count(*) > 2) then
    raise exception 'squad_club';
  end if;
  if v.cost > 100 then raise exception 'squad_budget'; end if;
  if p_captain is null or not p_captain = any (p_players) then raise exception 'squad_captain'; end if;
end;
$$;

/** Three matches so every club plays once, in an order drawn from the round's own id. */
create or replace function private.fantasy_draw_fixtures(p_round uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  with c as (select slug, row_number() over (order by md5(p_round::text || slug)) n from public.fantasy_clubs)
  insert into public.fantasy_fixtures (round_id, home, away)
  select p_round, a.slug, b.slug from c a join c b on b.n = a.n + 1 where a.n % 2 = 1;
$$;

/** A season: every club plays every other twice, one round a day at 19:00 South African time. */
create or replace function private.fantasy_new_season()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_season smallint := coalesce((select max(season) from public.fantasy_rounds where kind = 'league'), 0) + 1;
  v_first timestamptz := (date_trunc('day', now() at time zone 'Africa/Johannesburg') + interval '19 hours') at time zone 'Africa/Johannesburg';
  v_clubs text[];
  v_round uuid;
  a text; b text;
begin
  if v_first < now() + interval '1 hour' then v_first := v_first + interval '1 day'; end if;
  select array_agg(slug order by md5(v_season::text || slug)) into v_clubs from public.fantasy_clubs;
  for r in 0..9 loop
    insert into public.fantasy_rounds (kind, season, number, locks_at, match_seconds)
      values ('league', v_season, r + 1, v_first + make_interval(days => r), 900) returning id into v_round;
    -- Circle method: club 6 stays, the other five turn. The second half swaps home and away.
    for i in 0..2 loop
      a := case when i = 0 then v_clubs[6] else v_clubs[((r + i) % 5) + 1] end;
      b := case when i = 0 then v_clubs[(r % 5) + 1] else v_clubs[((r + 5 - i) % 5) + 1] end;
      if ((r % 5) + i) % 2 = 1 then select b, a into a, b; end if;
      if r >= 5 then select b, a into a, b; end if;
      insert into public.fantasy_fixtures (round_id, home, away) values (v_round, a, b);
    end loop;
  end loop;
end;
$$;

/** An Arena-run squad: a keeper and four outfield players of one club, best on the day drawn by the round. */
create or replace function private.fantasy_add_house(p_round uuid, p_club text)
returns void language sql security definer set search_path = public, pg_temp as $$
  with pool as (
    select slug, position, row_number() over (partition by position = 'GK' order by md5(p_round::text || slug)) n
      from public.fantasy_players where club = p_club and active),
  five as (select slug, position from pool where (position = 'GK' and n = 1) or (position <> 'GK' and n <= 4))
  insert into public.fantasy_entries (round_id, house, players, captain)
  select p_round, p_club, array_agg(slug), (select slug from five where position <> 'GK' order by md5(slug || p_round::text) limit 1)
    from five
  on conflict do nothing;
$$;

/** Points per player up to a minute of the match. */
create or replace function private.fantasy_points_at(p_round uuid, p_minute integer)
returns table (player text, points integer) language sql stable security definer set search_path = public, pg_temp as $$
  select e.p, sum(e.v)::integer
    from public.fantasy_fixtures f, jsonb_to_recordset(f.events) as e(m integer, p text, v integer)
   where f.round_id = p_round and e.m <= p_minute
   group by e.p;
$$;

/** The match minute now: null before kick-off, 0 to 89 while playing, 90 when it is over. */
create or replace function private.fantasy_minute(p_round public.fantasy_rounds)
returns integer language sql stable set search_path = public, pg_temp as $$
  select case when p_round.status = 'final' then 90
              when now() < p_round.locks_at then null
              else least(90, floor(extract(epoch from now() - p_round.locks_at) * 90 / p_round.match_seconds)::integer) end;
$$;

/**
 * Moves every due round forward: lock squads, then score rounds that have played out. Safe to call at any time and
 * from many members at once. Squads are taken at the first call after the lock and no edit can slip in between,
 * because saving a squad calls this first. Returns how many matches the match engine still has to play.
 */
create or replace function private.fantasy_advance()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.fantasy_rounds;
begin
  if exists (select 1 from public.fantasy_rounds where kind = 'league' and status = 'open' and locks_at > now())
     and not exists (select 1 from public.fantasy_rounds where status <> 'final' and locks_at <= now()) then
    return 0;
  end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_advance'));

  for v in select * from public.fantasy_rounds where status = 'open' and locks_at <= now() order by locks_at loop
    if v.kind = 'league' then
      insert into public.fantasy_entries (round_id, user_id, players, captain)
      select v.id, s.user_id, s.players, s.captain from public.fantasy_squads s where private.fantasy_can_play(s.user_id)
      on conflict do nothing;
    elsif v.kind = 'sprint' then
      perform private.fantasy_add_house(v.id, c.slug)
         from (select slug from public.fantasy_clubs order by md5(slug || v.id::text) limit 3) c;
      -- Somebody who joined and then started a break, or lost access, does not play.
      delete from public.fantasy_entries where round_id = v.id and user_id is not null and not private.fantasy_can_play(user_id);
    end if;
    update public.fantasy_rounds set status = 'locked' where id = v.id;
  end loop;

  for v in select * from public.fantasy_rounds r
            where status = 'locked' and now() >= locks_at + make_interval(secs => match_seconds)
              and not exists (select 1 from public.fantasy_fixtures f where f.round_id = r.id and f.events is null)
            order by locks_at loop
    update public.fantasy_rounds
       set status = 'final', final_at = now(),
           player_points = coalesce((select jsonb_object_agg(player, points) from private.fantasy_points_at(v.id, 90)), '{}'::jsonb)
     where id = v.id;
    with total as (
      select e.id, (select coalesce(sum(p.points * case when p.player = e.captain then 2 else 1 end), 0)
                      from private.fantasy_points_at(v.id, 90) p where p.player = any (e.players))::smallint pts
        from public.fantasy_entries e where e.round_id = v.id),
    ranked as (select id, pts, rank() over (order by pts desc) r from total)
    update public.fantasy_entries e set points = ranked.pts, rank = ranked.r from ranked where ranked.id = e.id;
  end loop;

  if not exists (select 1 from public.fantasy_rounds where kind = 'league' and status <> 'final') then
    perform private.fantasy_new_season();
  end if;
  return (select count(*) from public.fantasy_fixtures f join public.fantasy_rounds r on r.id = f.round_id
           where r.status = 'locked' and f.events is null);
end;
$$;

/** What the match engine needs. Server only. */
create or replace function public.fantasy_engine_pending()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'players', (select jsonb_agg(jsonb_build_object('slug', slug, 'club', club, 'position', position, 'rating', rating)) from public.fantasy_players where active),
    'fixtures', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'home', f.home, 'away', f.away, 'seed', f.seed))
      from public.fantasy_fixtures f join public.fantasy_rounds r on r.id = f.round_id where r.status = 'locked' and f.events is null), '[]'::jsonb));
$$;

/** Stores a result once; a second run of the same match changes nothing. Server only. */
create or replace function public.fantasy_engine_store(p_fixture uuid, p_home integer, p_away integer, p_events jsonb, p_engine text)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.fantasy_fixtures f
     set home_score = p_home, away_score = p_away, events = p_events, engine = p_engine, simulated_at = now()
    from public.fantasy_rounds r
   where f.id = p_fixture and f.events is null and r.id = f.round_id and r.status = 'locked';
$$;

create or replace function private.fantasy_name(p_user uuid, p_house text)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select display_name from public.profiles where id = p_user), (select name from public.fantasy_clubs where slug = p_house));
$$;

/** The next hourly sprint between 07:00 and 22:00 South African time, at least two minutes away. */
create or replace function private.fantasy_next_sprint_at()
returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select min(slot) at time zone 'Africa/Johannesburg' from (
    select date_trunc('hour', now() at time zone 'Africa/Johannesburg') + make_interval(hours => h) slot from generate_series(0, 24) h) s
   where slot at time zone 'Africa/Johannesburg' > now() + interval '2 minutes' and extract(hour from slot) between 7 and 22;
$$;

create or replace function private.fantasy_round_brief(p public.fantasy_rounds, p_user uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', p.id, 'kind', p.kind, 'season', p.season, 'number', p.number, 'locks_at', p.locks_at,
    'ends_at', p.locks_at + make_interval(secs => p.match_seconds), 'status', p.status, 'minute', private.fantasy_minute(p),
    'entered', exists (select 1 from public.fantasy_entries where round_id = p.id and user_id = p_user),
    'entries', (select count(*) from public.fantasy_entries where round_id = p.id and user_id is not null),
    'fixtures', (select jsonb_agg(jsonb_build_object('home', home, 'away', away) order by home) from public.fantasy_fixtures where round_id = p.id));
$$;

create or replace function public.fantasy_home()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_pending integer := private.fantasy_advance();
  v_season smallint := (select max(season) from public.fantasy_rounds where kind = 'league');
  v_sprint public.fantasy_rounds;
begin
  select * into v_sprint from public.fantasy_rounds where kind = 'sprint' and status = 'open' and locks_at > now() order by locks_at limit 1;
  return jsonb_build_object(
    'needs_engine', v_pending > 0,
    'now', now(),
    'name', private.fantasy_name(v_user, null),
    'squad', (select jsonb_build_object('players', players, 'captain', captain) from public.fantasy_squads where user_id = v_user),
    'next', (select private.fantasy_round_brief(r, v_user) from public.fantasy_rounds r
              where kind = 'league' and status = 'open' order by locks_at limit 1),
    'live', coalesce((select jsonb_agg(private.fantasy_round_brief(r, v_user) order by locks_at desc)
              from public.fantasy_rounds r where status = 'locked' and kind <> 'cup'), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(x.j order by x.locks_at desc) from (
        select r.locks_at, jsonb_build_object('id', r.id, 'kind', r.kind, 'number', r.number, 'locks_at', r.locks_at, 'points', e.points, 'rank', e.rank,
                 'of', (select count(*) from public.fantasy_entries o where o.round_id = r.id)) j
          from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
         where e.user_id = v_user and r.status = 'final' and r.kind <> 'cup' order by r.locks_at desc limit 5) x), '[]'::jsonb),
    'sprint', jsonb_build_object('locks_at', coalesce(v_sprint.locks_at, private.fantasy_next_sprint_at()), 'id', v_sprint.id,
       'entered', exists (select 1 from public.fantasy_entries where round_id = v_sprint.id and user_id = v_user),
       'entries', (select count(*) from public.fantasy_entries where round_id = v_sprint.id)),
    'season', (select jsonb_build_object('number', v_season, 'rank', t.rank, 'points', t.points, 'of', t.of) from (
        select user_id, sum(points) points, rank() over (order by sum(points) desc) rank, count(*) over () of
          from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
         where r.kind = 'league' and r.season = v_season and r.status = 'final' group by user_id) t where t.user_id = v_user));
end;
$$;

/** Clubs, players and how they have scored: last league round and the average of the last five. */
create or replace function public.fantasy_market()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_guard();
  return (
    with recent as (select player_points pp, row_number() over (order by locks_at desc) n from public.fantasy_rounds
                     where kind = 'league' and status = 'final' order by locks_at desc limit 5)
    select jsonb_build_object(
      'clubs', (select jsonb_agg(jsonb_build_object('slug', slug, 'name', name, 'code', short_code, 'color', color, 'color2', color_2) order by sort_order) from public.fantasy_clubs),
      'players', (select jsonb_agg(jsonb_build_object('slug', p.slug, 'club', p.club, 'name', p.name, 'position', p.position, 'price', p.price,
          'shirt', p.shirt, 'portrait', p.portrait,
          'last', (select (pp ->> p.slug)::integer from recent where n = 1),
          'average', (select round(avg(coalesce((pp ->> p.slug)::numeric, 0)), 1) from recent)) order by p.price desc, p.slug)
        from public.fantasy_players p where p.active)));
end;
$$;

create or replace function public.fantasy_save_squad(p_players text[], p_captain text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid := private.fantasy_guard();
begin
  -- Rounds that are due lock with the old five before the new one is saved.
  perform private.fantasy_advance();
  perform private.fantasy_check_squad(p_players, p_captain);
  insert into public.fantasy_squads (user_id, players, captain) values (v_user, p_players, p_captain)
  on conflict (user_id) do update set players = excluded.players, captain = excluded.captain, updated_at = now();
  update public.fantasy_entries e set players = p_players, captain = p_captain
    from public.fantasy_rounds r
   where r.id = e.round_id and e.user_id = v_user and r.kind = 'sprint' and r.status = 'open' and r.locks_at > now();
end;
$$;

/** Enters the next sprint with the member's five. The round is only created when somebody wants to play it. */
create or replace function public.fantasy_join_sprint()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_squad public.fantasy_squads;
  v_round uuid;
  v_at timestamptz;
begin
  perform private.fantasy_advance();
  select * into v_squad from public.fantasy_squads where user_id = v_user;
  if v_squad.user_id is null then raise exception 'no_squad'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_sprint'));
  select id into v_round from public.fantasy_rounds where kind = 'sprint' and status = 'open' and locks_at > now() order by locks_at limit 1;
  if v_round is null then
    v_at := private.fantasy_next_sprint_at();
    insert into public.fantasy_rounds (kind, number, locks_at, match_seconds)
      values ('sprint', (select count(*) + 1 from public.fantasy_rounds where kind = 'sprint'), v_at, 300) returning id into v_round;
    perform private.fantasy_draw_fixtures(v_round);
  end if;
  insert into public.fantasy_entries (round_id, user_id, players, captain) values (v_round, v_user, v_squad.players, v_squad.captain)
  on conflict (round_id, user_id) do nothing;
  return v_round;
end;
$$;

/** For testing: a sprint that kicks off in two minutes instead of on the hour. */
create or replace function public.fantasy_admin_quick_sprint()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_round uuid;
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  perform private.fantasy_guard();
  perform pg_advisory_xact_lock(hashtext('fantasy_sprint'));
  select id into v_round from public.fantasy_rounds where kind = 'sprint' and status = 'open' and locks_at between now() and now() + interval '3 minutes' limit 1;
  if v_round is not null then return v_round; end if;
  insert into public.fantasy_rounds (kind, number, locks_at, match_seconds)
    values ('sprint', (select count(*) + 1 from public.fantasy_rounds where kind = 'sprint'), now() + interval '2 minutes', 300) returning id into v_round;
  perform private.fantasy_draw_fixtures(v_round);
  perform private.log_admin_action('fantasy_quick_sprint', null, v_round::text, '{}'::jsonb);
  return v_round;
end;
$$;

/** One round as it stands this minute. Squads stay hidden until the lock; events appear as they are played. */
create or replace function public.fantasy_round(p_round uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_pending integer := private.fantasy_advance();
  v public.fantasy_rounds;
  v_minute integer;
begin
  select * into v from public.fantasy_rounds where id = p_round;
  if v.id is null then raise exception 'round_not_found'; end if;
  v_minute := private.fantasy_minute(v);
  return private.fantasy_round_brief(v, v_user) || jsonb_build_object(
    'needs_engine', v_pending > 0,
    'now', now(),
    'fixtures', (select jsonb_agg(jsonb_build_object('home', f.home, 'away', f.away,
        'home_score', s.h, 'away_score', s.a, 'events', s.ev) order by f.home)
      from public.fantasy_fixtures f
      left join lateral (
        select count(*) filter (where (e.t = 'goal' and e.c = f.home) or (e.t = 'own_goal' and e.c = f.away)) h,
               count(*) filter (where (e.t = 'goal' and e.c = f.away) or (e.t = 'own_goal' and e.c = f.home)) a,
               jsonb_agg(jsonb_build_object('m', e.m, 't', e.t, 'c', e.c, 'p', e.p, 'v', e.v) order by e.n) filter (where e.t not in ('start', 'sixty')) ev
          from rows from (jsonb_to_recordset(f.events) as (m integer, t text, c text, p text, v integer)) with ordinality as e(m, t, c, p, v, n)
         where e.m <= v_minute) s on v_minute is not null and f.events is not null
     where f.round_id = v.id),
    'table', case when v_minute is null then '[]'::jsonb else coalesce((
      with pts as materialized (select * from private.fantasy_points_at(v.id, v_minute)),
      total as (select e.id, e.user_id, e.house, e.players, e.captain,
                       (select coalesce(sum(p.points * case when p.player = e.captain then 2 else 1 end), 0) from pts p where p.player = any (e.players)) points
                  from public.fantasy_entries e where e.round_id = v.id),
      ranked as (select *, rank() over (order by points desc) rank from total)
      select jsonb_agg(jsonb_build_object('rank', rank, 'name', private.fantasy_name(user_id, house), 'house', house, 'me', user_id is not distinct from v_user,
               'players', players, 'captain', captain, 'points', points) order by rank, user_id = v_user desc nulls last, private.fantasy_name(user_id, house))
        from ranked where rank <= 50 or user_id = v_user), '[]'::jsonb) end,
    'player_points', case when v_minute is null then '{}'::jsonb else coalesce((select jsonb_object_agg(player, points) from private.fantasy_points_at(v.id, v_minute)), '{}'::jsonb) end);
end;
$$;

/** Season table: league rounds that are final. */
create or replace function public.fantasy_season_table(p_season integer default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_season integer := coalesce(p_season, (select max(season) from public.fantasy_rounds where kind = 'league' and status = 'final'),
                               (select max(season) from public.fantasy_rounds where kind = 'league'), 1);
begin
  return jsonb_build_object('season', v_season,
    'latest', (select max(season) from public.fantasy_rounds where kind = 'league'),
    'played', (select count(*) from public.fantasy_rounds where kind = 'league' and season = v_season and status = 'final'),
    'rounds', (select count(*) from public.fantasy_rounds where kind = 'league' and season = v_season),
    'table', coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'name', private.fantasy_name(user_id, null), 'me', user_id = v_user,
        'played', played, 'points', points, 'best', best) order by rank, user_id = v_user desc)
      from (select user_id, count(*) played, sum(points) points, max(points) best, rank() over (order by sum(points) desc) rank
              from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
             where r.kind = 'league' and r.season = v_season and r.status = 'final' group by user_id) t
     where rank <= 100 or user_id = v_user), '[]'::jsonb));
end;
$$;

revoke all on function private.fantasy_check_squad(text[], text), private.fantasy_draw_fixtures(uuid), private.fantasy_new_season(),
  private.fantasy_add_house(uuid, text), private.fantasy_points_at(uuid, integer), private.fantasy_minute(public.fantasy_rounds),
  private.fantasy_advance(), private.fantasy_name(uuid, text), private.fantasy_next_sprint_at(),
  private.fantasy_round_brief(public.fantasy_rounds, uuid) from public, anon, authenticated;
revoke all on function public.fantasy_engine_pending(), public.fantasy_engine_store(uuid, integer, integer, jsonb, text) from public, anon, authenticated;
grant execute on function public.fantasy_engine_pending(), public.fantasy_engine_store(uuid, integer, integer, jsonb, text) to service_role;
revoke all on function public.fantasy_home(), public.fantasy_market(), public.fantasy_save_squad(text[], text), public.fantasy_join_sprint(),
  public.fantasy_admin_quick_sprint(), public.fantasy_round(uuid), public.fantasy_season_table(integer) from public, anon;
grant execute on function public.fantasy_home(), public.fantasy_market(), public.fantasy_save_squad(text[], text), public.fantasy_join_sprint(),
  public.fantasy_admin_quick_sprint(), public.fantasy_round(uuid), public.fantasy_season_table(integer) to authenticated;

/** A deleted account keeps no squad and no access. Rounds already played stay in the tables as "Deleted user". */
create or replace function public.fantasy_on_anonymise()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.username::text like 'deleted-%' and old.username::text not like 'deleted-%' then
    delete from public.fantasy_squads where user_id = new.id;
    delete from public.fantasy_access where user_id = new.id;
    delete from public.fantasy_entries e using public.fantasy_rounds r where r.id = e.round_id and r.status = 'open' and e.user_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.fantasy_on_anonymise() from public, anon, authenticated;
drop trigger if exists fantasy_on_anonymise on public.profiles;
create trigger fantasy_on_anonymise after update of username on public.profiles for each row execute function public.fantasy_on_anonymise();

/** The member's own Arena data, added to the account data export. */
create or replace function private.fantasy_export()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('fantasy_arena', jsonb_build_object(
    'early_access_since', (select created_at from public.fantasy_access where user_id = auth.uid()),
    'squad', (select jsonb_build_object('players', players, 'captain', captain, 'updated_at', updated_at) from public.fantasy_squads where user_id = auth.uid()),
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('kind', r.kind, 'season', r.season, 'number', r.number, 'kick_off', r.locks_at,
        'players', e.players, 'captain', e.captain, 'points', e.points, 'rank', e.rank) order by r.locks_at)
      from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id where e.user_id = auth.uid()), '[]'::jsonb)));
$$;
revoke all on function private.fantasy_export() from public, anon;
grant execute on function private.fantasy_export() to authenticated;
create or replace function public.export_my_data()
returns jsonb language sql stable set search_path to 'public', 'private', 'pg_temp' as $$
  select private.export_my_data() || private.fantasy_export();
$$;

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-24-fantasy-arena', now(), '/privacy'),
  ('terms', '2026-12-24-fantasy-arena', now(), '/terms')
on conflict (kind, version) do nothing;
