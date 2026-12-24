-- Fantasy Arena: Mini-League tables with head to head, the Kasi Knockout Cup and Arena badges (owner, 23 Dec 2026).

/* A Mini-League whose captain switched Fantasy Arena on. Membership is always the Mini-League's own. */
create table if not exists public.fantasy_leagues (
  league_id uuid primary key references public.leagues(id) on delete cascade,
  added_by uuid references public.profiles(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists fantasy_leagues_added_by_idx on public.fantasy_leagues(added_by);

/* Who met whom in a league round. b is null when the league had an odd number of squads that day. */
create table if not exists public.fantasy_matchups (
  league_id uuid not null references public.fantasy_leagues(league_id) on delete cascade,
  round_id uuid not null references public.fantasy_rounds(id) on delete cascade,
  a uuid not null references public.profiles(id) on delete cascade,
  b uuid references public.profiles(id) on delete cascade,
  a_points smallint,
  b_points smallint,
  primary key (league_id, round_id, a)
);
create index if not exists fantasy_matchups_round_idx on public.fantasy_matchups(round_id);
create index if not exists fantasy_matchups_a_idx on public.fantasy_matchups(a);
create index if not exists fantasy_matchups_b_idx on public.fantasy_matchups(b);

create table if not exists public.fantasy_cups (
  id uuid primary key default gen_random_uuid(),
  number integer not null,
  starts_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'playing', 'final')),
  created_at timestamptz not null default now()
);
create index if not exists fantasy_cups_open_idx on public.fantasy_cups(starts_at) where status <> 'final';

alter table public.fantasy_rounds add column if not exists cup_id uuid references public.fantasy_cups(id) on delete cascade;
alter table public.fantasy_rounds add column if not exists stage smallint;
create unique index if not exists fantasy_rounds_cup_key on public.fantasy_rounds(cup_id, stage) where cup_id is not null;

create table if not exists public.fantasy_cup_entries (
  id uuid primary key default gen_random_uuid(),
  cup_id uuid not null references public.fantasy_cups(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  house text,
  players text[] not null check (cardinality(players) = 5),
  captain text not null,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (house is null)),
  unique (cup_id, user_id),
  unique (cup_id, house)
);
create index if not exists fantasy_cup_entries_user_idx on public.fantasy_cup_entries(user_id);

create table if not exists public.fantasy_cup_ties (
  cup_id uuid not null references public.fantasy_cups(id) on delete cascade,
  stage smallint not null check (stage between 1 and 3),
  slot smallint not null check (slot between 1 and 4),
  a uuid not null references public.fantasy_cup_entries(id) on delete cascade,
  b uuid not null references public.fantasy_cup_entries(id) on delete cascade,
  a_points smallint,
  b_points smallint,
  winner uuid references public.fantasy_cup_entries(id) on delete cascade,
  primary key (cup_id, stage, slot)
);
create index if not exists fantasy_cup_ties_a_idx on public.fantasy_cup_ties(a);
create index if not exists fantasy_cup_ties_b_idx on public.fantasy_cup_ties(b);
create index if not exists fantasy_cup_ties_winner_idx on public.fantasy_cup_ties(winner);

/* Badges stay inside the Arena. They are never earned from what happens in a private league (Project Rules). */
create table if not exists public.fantasy_badges (
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge text not null,
  round_id uuid references public.fantasy_rounds(id) on delete set null,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge)
);
create index if not exists fantasy_badges_round_idx on public.fantasy_badges(round_id);

alter table public.fantasy_leagues enable row level security;
alter table public.fantasy_matchups enable row level security;
alter table public.fantasy_cups enable row level security;
alter table public.fantasy_cup_entries enable row level security;
alter table public.fantasy_cup_ties enable row level security;
alter table public.fantasy_badges enable row level security;
revoke all on public.fantasy_leagues, public.fantasy_matchups, public.fantasy_cups, public.fantasy_cup_entries,
  public.fantasy_cup_ties, public.fantasy_badges from anon, authenticated;
create policy fantasy_leagues_member on public.fantasy_leagues for select to authenticated
  using (public.is_league_member(league_id) and private.fantasy_can_play((select auth.uid())));
create policy fantasy_matchups_member on public.fantasy_matchups for select to authenticated
  using (public.is_league_member(league_id) and private.fantasy_can_play((select auth.uid())));
create policy fantasy_cups_admin on public.fantasy_cups for select to authenticated using ((select private.is_admin()));
create policy fantasy_cup_ties_admin on public.fantasy_cup_ties for select to authenticated using ((select private.is_admin()));
create policy fantasy_cup_entries_own on public.fantasy_cup_entries for select to authenticated
  using (user_id = (select auth.uid()) and private.fantasy_can_play((select auth.uid())));
create policy fantasy_badges_own on public.fantasy_badges for select to authenticated
  using (user_id = (select auth.uid()) and private.fantasy_can_play((select auth.uid())));

/** The five an Arena squad fields: one club's players, or anybody's for Arena Select. */
create or replace function private.fantasy_house_five(p_key uuid, p_house text)
returns table (players text[], captain text) language sql stable security definer set search_path = public, pg_temp as $$
  with pool as (
    select slug, position, row_number() over (partition by position = 'GK' order by md5(p_key::text || slug)) n
      from public.fantasy_players where active and (club = p_house or p_house = 'arena-select')),
  five as (select slug, position from pool where (position = 'GK' and n = 1) or (position <> 'GK' and n <= 4))
  select array_agg(slug), (select slug from five where position <> 'GK' order by md5(slug || p_key::text) limit 1) from five;
$$;
create or replace function private.fantasy_add_house(p_round uuid, p_club text)
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into public.fantasy_entries (round_id, house, players, captain)
  select p_round, p_club, h.players, h.captain from private.fantasy_house_five(p_round, p_club) h
  on conflict do nothing;
$$;
create or replace function private.fantasy_name(p_user uuid, p_house text)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case when p_house = 'arena-select' then 'Arena Select'
              else coalesce((select display_name from public.profiles where id = p_user), (select name from public.fantasy_clubs where slug = p_house)) end;
$$;

/** Points of one five in one round up to a minute, captain doubled. */
create or replace function private.fantasy_five_points(p_round uuid, p_minute integer, p_players text[], p_captain text)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(p.points * case when p.player = p_captain then 2 else 1 end), 0)::integer
    from private.fantasy_points_at(p_round, p_minute) p where p.player = any (p_players);
$$;

/** Pairs every Mini-League's squads for a league round that has just locked. Everybody meets everybody in turn. */
create or replace function private.fantasy_draw_matchups(p_round public.fantasy_rounds)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_league uuid;
  v uuid[];
  n integer;
  turn integer := p_round.season * 10 + p_round.number;
  x uuid; y uuid;
begin
  for v_league in select f.league_id from public.fantasy_leagues f join public.leagues l on l.id = f.league_id
                   where f.active and l.archived_at is null loop
    select array_agg(e.user_id order by md5(v_league::text || e.user_id::text)) into v
      from public.fantasy_entries e join public.league_members m on m.user_id = e.user_id and m.league_id = v_league and m.left_at is null
     where e.round_id = p_round.id;
    n := coalesce(cardinality(v), 0);
    continue when n = 0;
    if n % 2 = 1 then v := v || null::uuid; n := n + 1; end if;
    for i in 0..(n / 2 - 1) loop
      x := case when i = 0 then v[1] else v[2 + (i - 1 + turn) % (n - 1)] end;
      y := v[2 + (n - 2 - i + turn) % (n - 1)];
      if x is null then x := y; y := null; end if;
      insert into public.fantasy_matchups (league_id, round_id, a, b) values (v_league, p_round.id, x, y) on conflict do nothing;
    end loop;
  end loop;
end;
$$;

/** Starts a cup: Arena squads fill the empty places and the draw is made. */
create or replace function private.fantasy_start_cup(p_cup uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_free integer;
begin
  delete from public.fantasy_cup_entries where cup_id = p_cup and user_id is not null and not private.fantasy_can_play(user_id);
  select 8 - count(*) into v_free from public.fantasy_cup_entries where cup_id = p_cup;
  insert into public.fantasy_cup_entries (cup_id, house, players, captain)
  select p_cup, h.house, f.players, f.captain
    from (select house from (select slug house, md5(p_cup::text || slug) o from public.fantasy_clubs
                             union all select 'arena-select', '~') s order by o limit greatest(v_free, 0)) h,
         lateral private.fantasy_house_five(p_cup, h.house) f
  on conflict do nothing;
  -- Nobody left to play: an eighth place cannot be filled, so the cup is called off rather than played by the Arena alone.
  if (select count(*) from public.fantasy_cup_entries where cup_id = p_cup) < 8 then
    update public.fantasy_cups set status = 'final' where id = p_cup;
    delete from public.fantasy_rounds where cup_id = p_cup;
    return;
  end if;
  insert into public.fantasy_cup_ties (cup_id, stage, slot, a, b)
  select p_cup, 1, (x.n + 1) / 2, x.id, y.id
    from (select id, row_number() over (order by md5(p_cup::text || id::text)) n from public.fantasy_cup_entries where cup_id = p_cup) x
    join (select id, row_number() over (order by md5(p_cup::text || id::text)) n from public.fantasy_cup_entries where cup_id = p_cup) y on y.n = x.n + 1
   where x.n % 2 = 1;
  update public.fantasy_cups set status = 'playing' where id = p_cup;
end;
$$;

/** Settles a cup round. Level on points: the cheaper five goes through, then the one that entered first. */
create or replace function private.fantasy_settle_cup(p_round public.fantasy_rounds)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  with s as (
    select t.slot, a.id a_id, b.id b_id,
           case when a.house is null and not exists (select 1 from public.fantasy_entries e where e.round_id = p_round.id and e.user_id = a.user_id) then 0
                else private.fantasy_five_points(p_round.id, 90, a.players, a.captain) end ap,
           case when b.house is null and not exists (select 1 from public.fantasy_entries e where e.round_id = p_round.id and e.user_id = b.user_id) then 0
                else private.fantasy_five_points(p_round.id, 90, b.players, b.captain) end bp,
           (select sum(price) from public.fantasy_players where slug = any (a.players)) ac,
           (select sum(price) from public.fantasy_players where slug = any (b.players)) bc,
           a.created_at at_a, b.created_at at_b
      from public.fantasy_cup_ties t join public.fantasy_cup_entries a on a.id = t.a join public.fantasy_cup_entries b on b.id = t.b
     where t.cup_id = p_round.cup_id and t.stage = p_round.stage)
  update public.fantasy_cup_ties t
     set a_points = s.ap, b_points = s.bp,
         winner = case when (s.ap, -s.ac, s.at_b, s.a_id) > (s.bp, -s.bc, s.at_a, s.b_id) then s.a_id else s.b_id end
    from s where t.cup_id = p_round.cup_id and t.stage = p_round.stage and t.slot = s.slot;
  if p_round.stage < 3 then
    insert into public.fantasy_cup_ties (cup_id, stage, slot, a, b)
    select x.cup_id, x.stage + 1, (x.slot + 1) / 2, x.winner, y.winner
      from public.fantasy_cup_ties x join public.fantasy_cup_ties y on y.cup_id = x.cup_id and y.stage = x.stage and y.slot = x.slot + 1
     where x.cup_id = p_round.cup_id and x.stage = p_round.stage and x.slot % 2 = 1
    on conflict do nothing;
  else
    update public.fantasy_cups set status = 'final' where id = p_round.cup_id;
  end if;
end;
$$;

/** Gives badges for a round that has just been scored. */
create or replace function private.fantasy_award(p_round public.fantasy_rounds)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_members integer := (select count(*) from public.fantasy_entries where round_id = p_round.id and user_id is not null);
begin
  insert into public.fantasy_badges (user_id, badge, round_id)
  select e.user_id, b.badge, p_round.id
    from public.fantasy_entries e
    cross join lateral (values
      ('debut', true),
      ('squad_goals', (select count(*) = 5 from unnest(e.players) s(slug)
                        where coalesce((select (r.player_points ->> s.slug)::integer from public.fantasy_rounds r where r.id = p_round.id), 0) >= 2)),
      ('captains_call', coalesce((select 2 * (r.player_points ->> e.captain)::integer from public.fantasy_rounds r where r.id = p_round.id), 0) >= 20),
      ('tactician', p_round.kind = 'league' and v_members >= 10
          and (select count(*) from public.fantasy_entries o where o.round_id = p_round.id and o.user_id is not null and o.points > e.points) < ceil(v_members / 10.0))
    ) b(badge, won)
   where e.round_id = p_round.id and e.user_id is not null and b.won
  on conflict do nothing;

  if p_round.kind = 'league' then
    insert into public.fantasy_badges (user_id, badge, round_id)
    select t.user_id, b.badge, p_round.id
      from (select e.user_id, sum(o.points) total,
                   sum(o.points) filter (where date_trunc('week', r.locks_at at time zone 'Africa/Johannesburg')
                                             = date_trunc('week', p_round.locks_at at time zone 'Africa/Johannesburg')) week
              from public.fantasy_entries e
              join public.fantasy_entries o on o.user_id = e.user_id
              join public.fantasy_rounds r on r.id = o.round_id and r.kind = 'league' and r.status = 'final'
             where e.round_id = p_round.id and e.user_id is not null group by e.user_id) t
     cross join lateral (values ('centurion', t.total >= 100), ('half_century', t.total >= 500), ('grand_master', t.total >= 1000),
                                ('ton_up', t.week >= 100)) b(badge, won)
     where b.won
    on conflict do nothing;

    -- Above the average of the other squads in this round and the two before it.
    insert into public.fantasy_badges (user_id, badge, round_id)
    select x.user_id, 'streak_master', p_round.id
      from (select e.user_id, e.points > avg(e.points) over (partition by e.round_id) beat
              from public.fantasy_entries e
             where e.user_id is not null and e.round_id in (select id from public.fantasy_rounds
                    where kind = 'league' and status = 'final' and locks_at <= p_round.locks_at order by locks_at desc limit 3)) x
     group by x.user_id having count(*) = 3 and bool_and(x.beat)
    on conflict do nothing;

    -- Top of the table when the season ends, with at least four members in it.
    if not exists (select 1 from public.fantasy_rounds where kind = 'league' and season = p_round.season and status <> 'final') then
      insert into public.fantasy_badges (user_id, badge, round_id)
      select user_id, 'arena_legend', p_round.id
        from (select e.user_id, rank() over (order by sum(e.points) desc) r, count(*) over () n
                from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
               where r.kind = 'league' and r.season = p_round.season and e.user_id is not null group by e.user_id) s
       where s.r = 1 and s.n >= 4
      on conflict do nothing;
    end if;
  elsif p_round.kind = 'cup' and p_round.stage = 2 then
    insert into public.fantasy_badges (user_id, badge, round_id)
    select c.user_id, 'survivor', p_round.id
      from public.fantasy_cup_ties t join public.fantasy_cup_entries c on c.id = t.winner
     where t.cup_id = p_round.cup_id and t.stage = 2 and c.user_id is not null
    on conflict do nothing;
  end if;
end;
$$;

/**
 * Moves every due round forward: score rounds that have played out, then lock the ones that are due. Safe to call at
 * any time and from many members at once. Squads are taken at the first call after the lock and no edit can slip in
 * between, because saving a squad calls this first. Returns how many matches the match engine still has to play.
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

  for v in select * from public.fantasy_rounds r
            where status = 'locked' and now() >= locks_at + make_interval(secs => match_seconds)
              and not exists (select 1 from public.fantasy_fixtures f where f.round_id = r.id and f.events is null)
            order by locks_at, stage loop
    update public.fantasy_rounds
       set status = 'final', final_at = now(),
           player_points = coalesce((select jsonb_object_agg(player, points) from private.fantasy_points_at(v.id, 90)), '{}'::jsonb)
     where id = v.id;
    with ranked as (
      select e.id, private.fantasy_five_points(v.id, 90, e.players, e.captain) pts from public.fantasy_entries e where e.round_id = v.id)
    update public.fantasy_entries e set points = ranked.pts, rank = (select count(*) + 1 from ranked o where o.pts > ranked.pts)
      from ranked where ranked.id = e.id;
    if v.kind = 'league' then
      update public.fantasy_matchups m
         set a_points = (select points from public.fantasy_entries where round_id = v.id and user_id = m.a),
             b_points = (select points from public.fantasy_entries where round_id = v.id and user_id = m.b)
       where m.round_id = v.id;
    elsif v.kind = 'cup' then
      perform private.fantasy_settle_cup(v);
    end if;
    perform private.fantasy_award(v);
  end loop;

  for v in select * from public.fantasy_rounds where status = 'open' and locks_at <= now() order by locks_at, stage loop
    if v.kind = 'league' then
      insert into public.fantasy_entries (round_id, user_id, players, captain)
      select v.id, s.user_id, s.players, s.captain from public.fantasy_squads s where private.fantasy_can_play(s.user_id)
      on conflict do nothing;
      perform private.fantasy_draw_matchups(v);
    elsif v.kind = 'sprint' then
      perform private.fantasy_add_house(v.id, c.slug)
         from (select slug from public.fantasy_clubs order by md5(slug || v.id::text) limit 3) c;
      -- Somebody who joined and then started a break, or lost access, does not play.
      delete from public.fantasy_entries where round_id = v.id and user_id is not null and not private.fantasy_can_play(user_id);
    else
      if v.stage = 1 then
        perform private.fantasy_start_cup(v.cup_id);
      elsif exists (select 1 from public.fantasy_rounds where cup_id = v.cup_id and stage = v.stage - 1 and status <> 'final') then
        continue; -- the round before it is still being played
      end if;
      insert into public.fantasy_entries (round_id, user_id, house, players, captain)
      select v.id, c.user_id, c.house, c.players, c.captain
        from public.fantasy_cup_ties t join public.fantasy_cup_entries c on c.id in (t.a, t.b)
       where t.cup_id = v.cup_id and t.stage = v.stage and (c.user_id is null or private.fantasy_can_play(c.user_id))
      on conflict do nothing;
    end if;
    update public.fantasy_rounds set status = 'locked' where id = v.id;
  end loop;

  if not exists (select 1 from public.fantasy_rounds where kind = 'league' and status <> 'final') then
    perform private.fantasy_new_season();
  end if;
  return (select count(*) from public.fantasy_fixtures f join public.fantasy_rounds r on r.id = f.round_id
           where r.status = 'locked' and f.events is null);
end;
$$;

/** Tonight's cup: 20:00 South African time, after the daily round. */
create or replace function private.fantasy_next_cup_at()
returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select min(slot) from (
    select (date_trunc('day', now() at time zone 'Africa/Johannesburg') + make_interval(days => d, hours => 20)) at time zone 'Africa/Johannesburg' slot
      from generate_series(0, 1) d) s where slot > now() + interval '2 minutes';
$$;

create or replace function private.fantasy_make_cup(p_at timestamptz, p_gap integer, p_match integer)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cup uuid; v_round uuid; v_number integer := (select count(*) + 1 from public.fantasy_cups);
begin
  insert into public.fantasy_cups (number, starts_at) values (v_number, p_at) returning id into v_cup;
  for s in 1..3 loop
    insert into public.fantasy_rounds (kind, number, locks_at, match_seconds, cup_id, stage)
      values ('cup', v_number, p_at + make_interval(secs => p_gap * (s - 1)), p_match, v_cup, s) returning id into v_round;
    perform private.fantasy_draw_fixtures(v_round);
  end loop;
  return v_cup;
end;
$$;

/** Enters the next cup with the member's five. Eight places; when a cup is full the next one opens at the same time. */
create or replace function public.fantasy_join_cup()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_squad public.fantasy_squads;
  v_cup uuid;
begin
  perform private.fantasy_advance();
  select * into v_squad from public.fantasy_squads where user_id = v_user;
  if v_squad.user_id is null then raise exception 'no_squad'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_cup'));
  select c.id into v_cup from public.fantasy_cups c join public.fantasy_cup_entries e on e.cup_id = c.id and e.user_id = v_user
   where c.status = 'open' and c.starts_at > now() limit 1;
  if v_cup is not null then return v_cup; end if;
  select c.id into v_cup from public.fantasy_cups c where c.status = 'open' and c.starts_at > now()
     and (select count(*) from public.fantasy_cup_entries e where e.cup_id = c.id) < 8 order by c.starts_at, c.number limit 1;
  if v_cup is null then v_cup := private.fantasy_make_cup(private.fantasy_next_cup_at(), 600, 300); end if;
  insert into public.fantasy_cup_entries (cup_id, user_id, players, captain) values (v_cup, v_user, v_squad.players, v_squad.captain);
  return v_cup;
end;
$$;

/** For testing: a cup that starts in two minutes and is over about nine minutes later. */
create or replace function public.fantasy_admin_quick_cup()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cup uuid;
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  perform private.fantasy_guard();
  perform pg_advisory_xact_lock(hashtext('fantasy_cup'));
  select id into v_cup from public.fantasy_cups where status = 'open' and starts_at between now() and now() + interval '3 minutes' limit 1;
  if v_cup is not null then return v_cup; end if;
  v_cup := private.fantasy_make_cup(now() + interval '2 minutes', 180, 150);
  perform private.log_admin_action('fantasy_quick_cup', null, v_cup::text, '{}'::jsonb);
  return v_cup;
end;
$$;

/** The bracket as it stands. With no id: the cup you are in, or the newest one. */
create or replace function public.fantasy_cup(p_cup uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_pending integer := private.fantasy_advance();
  v public.fantasy_cups;
begin
  select c.* into v from public.fantasy_cups c
   where c.id = p_cup or p_cup is null
   order by exists (select 1 from public.fantasy_cup_entries e where e.cup_id = c.id and e.user_id = v_user) desc, c.starts_at desc, c.number desc limit 1;
  if v.id is null and p_cup is not null then raise exception 'cup_not_found'; end if;
  return jsonb_build_object('needs_engine', v_pending > 0, 'now', now(), 'next_at', private.fantasy_next_cup_at(),
    'cup', case when v.id is null then null else jsonb_build_object(
      'id', v.id, 'number', v.number, 'starts_at', v.starts_at, 'status', v.status,
      'entered', exists (select 1 from public.fantasy_cup_entries where cup_id = v.id and user_id = v_user),
      'entries', (select count(*) from public.fantasy_cup_entries where cup_id = v.id),
      'names', case when v.status = 'open' then (select jsonb_agg(private.fantasy_name(user_id, house) order by created_at) from public.fantasy_cup_entries where cup_id = v.id) end,
      'stages', (select jsonb_agg(jsonb_build_object('stage', stage, 'round_id', id, 'locks_at', locks_at, 'status', status, 'minute', private.fantasy_minute(r)) order by stage)
                   from public.fantasy_rounds r where cup_id = v.id),
      'ties', coalesce((select jsonb_agg(jsonb_build_object('stage', t.stage, 'slot', t.slot,
          'a', jsonb_build_object('name', private.fantasy_name(a.user_id, a.house), 'house', a.house, 'me', a.user_id is not distinct from v_user,
                 'points', coalesce(t.a_points, case when private.fantasy_minute(r) is not null then private.fantasy_five_points(r.id, private.fantasy_minute(r), a.players, a.captain) end)),
          'b', jsonb_build_object('name', private.fantasy_name(b.user_id, b.house), 'house', b.house, 'me', b.user_id is not distinct from v_user,
                 'points', coalesce(t.b_points, case when private.fantasy_minute(r) is not null then private.fantasy_five_points(r.id, private.fantasy_minute(r), b.players, b.captain) end)),
          'winner', case t.winner when t.a then 'a' when t.b then 'b' end) order by t.stage, t.slot)
        from public.fantasy_cup_ties t join public.fantasy_cup_entries a on a.id = t.a join public.fantasy_cup_entries b on b.id = t.b
        join public.fantasy_rounds r on r.cup_id = t.cup_id and r.stage = t.stage where t.cup_id = v.id), '[]'::jsonb)) end);
end;
$$;

/** The member's private Mini-Leagues and whether Fantasy Arena is on in each. */
create or replace function public.fantasy_my_leagues()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_user uuid := private.fantasy_guard();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'captain', l.owner_id = v_user, 'on', coalesce(f.active, false),
      'members', (select count(*) from public.league_members x where x.league_id = l.id and x.left_at is null),
      'ready', (select count(*) from public.league_members x join public.fantasy_squads s on s.user_id = x.user_id
                 where x.league_id = l.id and x.left_at is null and private.fantasy_can_play(x.user_id)))
      order by coalesce(f.active, false) desc, l.name)
    from public.leagues l join public.league_members m on m.league_id = l.id and m.user_id = v_user and m.left_at is null
    left join public.fantasy_leagues f on f.league_id = l.id
   where l.archived_at is null and l.public_key is null), '[]'::jsonb);
end;
$$;

/** The captain switches Fantasy Arena on or off for a private Mini-League. History is kept. */
create or replace function public.fantasy_set_league(p_league uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid := private.fantasy_guard();
begin
  if not exists (select 1 from public.leagues where id = p_league and owner_id = v_user and archived_at is null and public_key is null) then
    raise exception 'not_captain';
  end if;
  insert into public.fantasy_leagues (league_id, added_by, active) values (p_league, v_user, p_on)
  on conflict (league_id) do update set active = excluded.active;
end;
$$;

/** One Mini-League in the Arena: this season's table (3 for a win, 1 for a draw, then points) and the latest matchups. */
create or replace function public.fantasy_league(p_league uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_pending integer := private.fantasy_advance();
  v_season smallint;
  v_last public.fantasy_rounds;
begin
  if not public.is_league_member(p_league) or not exists (select 1 from public.fantasy_leagues where league_id = p_league and active) then
    raise exception 'league_not_found';
  end if;
  select r.* into v_last from public.fantasy_rounds r join public.fantasy_matchups m on m.round_id = r.id and m.league_id = p_league order by r.locks_at desc limit 1;
  v_season := coalesce(v_last.season, (select max(season) from public.fantasy_rounds where kind = 'league'));
  return jsonb_build_object('needs_engine', v_pending > 0, 'now', now(), 'season', v_season,
    'name', (select name from public.leagues where id = p_league),
    'captain', (select owner_id = v_user from public.leagues where id = p_league),
    'next_at', (select min(locks_at) from public.fantasy_rounds where kind = 'league' and status = 'open'),
    'round', case when v_last.id is null then null else jsonb_build_object('id', v_last.id, 'number', v_last.number, 'status', v_last.status, 'minute', private.fantasy_minute(v_last)) end,
    'matchups', coalesce((select jsonb_agg(jsonb_build_object(
        'a', private.fantasy_name(m.a, null), 'b', private.fantasy_name(m.b, null), 'mine', m.a = v_user or coalesce(m.b = v_user, false),
        'a_me', m.a = v_user, 'b_me', coalesce(m.b = v_user, false),
        'a_points', coalesce(m.a_points, (select private.fantasy_five_points(v_last.id, private.fantasy_minute(v_last), e.players, e.captain) from public.fantasy_entries e where e.round_id = v_last.id and e.user_id = m.a)),
        'b_points', coalesce(m.b_points, (select private.fantasy_five_points(v_last.id, private.fantasy_minute(v_last), e.players, e.captain) from public.fantasy_entries e where e.round_id = v_last.id and e.user_id = m.b)))
        order by (m.a = v_user or coalesce(m.b = v_user, false)) desc, m.b is null) from public.fantasy_matchups m where m.league_id = p_league and m.round_id = v_last.id), '[]'::jsonb),
    'table', coalesce((
      with sides as (
        select m.a who, m.a_points mine, m.b_points theirs, m.b is not null met from public.fantasy_matchups m join public.fantasy_rounds r on r.id = m.round_id
         where m.league_id = p_league and r.season = v_season and r.status = 'final'
        union all
        select m.b, m.b_points, m.a_points, true from public.fantasy_matchups m join public.fantasy_rounds r on r.id = m.round_id
         where m.league_id = p_league and r.season = v_season and r.status = 'final' and m.b is not null),
      t as (select who, count(*) filter (where met and mine > theirs) w, count(*) filter (where met and mine = theirs) d,
                   count(*) filter (where met and mine < theirs) l, coalesce(sum(mine), 0) points from sides group by who),
      ranked as (select *, w * 3 + d score, rank() over (order by w * 3 + d desc, points desc) rank from t)
      select jsonb_agg(jsonb_build_object('rank', rank, 'name', private.fantasy_name(who, null), 'me', who = v_user,
               'w', w, 'd', d, 'l', l, 'points', points, 'score', score) order by rank, private.fantasy_name(who, null)) from ranked), '[]'::jsonb));
end;
$$;

create or replace function public.fantasy_my_badges()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_user uuid := private.fantasy_guard();
begin
  return jsonb_build_object(
    'total', (select coalesce(sum(e.points), 0) from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
               where e.user_id = v_user and r.kind = 'league' and r.status = 'final'),
    'earned', coalesce((select jsonb_object_agg(badge, earned_at) from public.fantasy_badges where user_id = v_user), '{}'::jsonb));
end;
$$;

/** Contests on the Arena home page, beside fantasy_home. */
create or replace function public.fantasy_home_extras()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_open public.fantasy_cups;
begin
  select c.* into v_open from public.fantasy_cups c where c.status = 'open' and c.starts_at > now()
   order by exists (select 1 from public.fantasy_cup_entries e where e.cup_id = c.id and e.user_id = v_user) desc, c.starts_at limit 1;
  return jsonb_build_object(
    'cup', jsonb_build_object('id', v_open.id, 'starts_at', coalesce(v_open.starts_at, private.fantasy_next_cup_at()),
      'entered', exists (select 1 from public.fantasy_cup_entries where cup_id = v_open.id and user_id = v_user),
      'entries', (select count(*) from public.fantasy_cup_entries where cup_id = v_open.id),
      'live', (select c.id from public.fantasy_cups c where c.status = 'playing'
                order by exists (select 1 from public.fantasy_cup_entries e where e.cup_id = c.id and e.user_id = v_user) desc limit 1)),
    'badges', (select count(*) from public.fantasy_badges where user_id = v_user));
end;
$$;

/** Saving a five also updates sprints and cups the member has joined that have not started. */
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
  update public.fantasy_cup_entries e set players = p_players, captain = p_captain
    from public.fantasy_cups c
   where c.id = e.cup_id and e.user_id = v_user and c.status = 'open' and c.starts_at > now();
end;
$$;

create or replace function public.fantasy_on_anonymise()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.username::text like 'deleted-%' and old.username::text not like 'deleted-%' then
    delete from public.fantasy_squads where user_id = new.id;
    delete from public.fantasy_access where user_id = new.id;
    delete from public.fantasy_badges where user_id = new.id;
    delete from public.fantasy_entries e using public.fantasy_rounds r where r.id = e.round_id and r.status = 'open' and e.user_id = new.id;
    delete from public.fantasy_cup_entries e using public.fantasy_cups c where c.id = e.cup_id and c.status = 'open' and e.user_id = new.id;
  end if;
  return new;
end;
$$;

create or replace function private.fantasy_export()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('fantasy_arena', jsonb_build_object(
    'early_access_since', (select created_at from public.fantasy_access where user_id = auth.uid()),
    'squad', (select jsonb_build_object('players', players, 'captain', captain, 'updated_at', updated_at) from public.fantasy_squads where user_id = auth.uid()),
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('kind', r.kind, 'season', r.season, 'number', r.number, 'kick_off', r.locks_at,
        'players', e.players, 'captain', e.captain, 'points', e.points, 'rank', e.rank) order by r.locks_at)
      from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id where e.user_id = auth.uid()), '[]'::jsonb),
    'cups', coalesce((select jsonb_agg(jsonb_build_object('number', c.number, 'starts_at', c.starts_at, 'players', e.players, 'captain', e.captain) order by c.starts_at)
      from public.fantasy_cup_entries e join public.fantasy_cups c on c.id = e.cup_id where e.user_id = auth.uid()), '[]'::jsonb),
    'badges', coalesce((select jsonb_agg(jsonb_build_object('badge', badge, 'earned_at', earned_at) order by earned_at) from public.fantasy_badges where user_id = auth.uid()), '[]'::jsonb)));
$$;

revoke all on function private.fantasy_house_five(uuid, text), private.fantasy_five_points(uuid, integer, text[], text),
  private.fantasy_draw_matchups(public.fantasy_rounds), private.fantasy_start_cup(uuid), private.fantasy_settle_cup(public.fantasy_rounds),
  private.fantasy_award(public.fantasy_rounds), private.fantasy_next_cup_at(), private.fantasy_make_cup(timestamptz, integer, integer)
  from public, anon, authenticated;
revoke all on function public.fantasy_join_cup(), public.fantasy_admin_quick_cup(), public.fantasy_cup(uuid), public.fantasy_my_leagues(),
  public.fantasy_set_league(uuid, boolean), public.fantasy_league(uuid), public.fantasy_my_badges(), public.fantasy_home_extras() from public, anon;
grant execute on function public.fantasy_join_cup(), public.fantasy_admin_quick_cup(), public.fantasy_cup(uuid), public.fantasy_my_leagues(),
  public.fantasy_set_league(uuid, boolean), public.fantasy_league(uuid), public.fantasy_my_badges(), public.fantasy_home_extras() to authenticated;

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-24-fantasy-arena-leagues', now(), '/privacy')
on conflict (kind, version) do nothing;
