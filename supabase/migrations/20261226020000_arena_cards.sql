-- Fantasy Arena trading cards (owner approved the three designs, the Arena Points prices and the 5% boost, 26 Dec 2026).
-- A card is earned with Arena Points from daily rounds. Football points unlock football cards, and so on for each sport.
-- While the player on a card is in the holder's five, he scores a little more for that holder in daily rounds only.
-- One card counts per five. Sprints, the cup and Face-Off are the same for everybody.
--
-- SHIPS SWITCHED OFF: fantasy_cards_state is 'off'. 'admins' lets admins try it, 'on' is every member with Arena access.
-- No money: a card cannot be bought, sold or swapped here. Spending points never touches a place on the table.
-- The pictures are in a private bucket and are only read through short-lived links.

insert into public.app_settings (key, value) values ('fantasy_cards_state', 'off') on conflict (key) do nothing;

/* ---------- Tables ---------- */

create table if not exists public.fantasy_cards (
  slug text primary key references public.fantasy_players(slug) on delete restrict,
  tier text not null default 'rare' check (tier in ('rare')),
  price integer not null check (price between 1 and 100000),
  boost numeric not null default 0.05 check (boost between 0 and 0.25),
  edition integer not null default 500 check (edition between 1 and 10000),
  /* The folder of its pictures. Empty: the card is not finished and nobody sees it. */
  art text check (art ~ '^[a-z0-9-]+/v[0-9]+$'),
  active boolean not null default true,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.fantasy_card_holders (
  card text not null references public.fantasy_cards(slug) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete cascade,
  number integer not null check (number > 0),
  paid integer not null default 0 check (paid >= 0),
  given_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, card),
  unique (card, number)
);
create index if not exists fantasy_card_holders_given_by_idx on public.fantasy_card_holders(given_by);

-- The boosts a five kicked off with, so a card unlocked, given or changed later never moves a round already under way.
alter table public.fantasy_entries add column if not exists card_boosts jsonb;

alter table public.fantasy_cards enable row level security;
alter table public.fantasy_card_holders enable row level security;
revoke all on public.fantasy_cards, public.fantasy_card_holders from anon, authenticated;
grant select, insert, update, delete on public.fantasy_cards, public.fantasy_card_holders to service_role;

insert into public.fantasy_cards (slug, price, sort_order)
select p.slug, case p.sport when 'rugby' then 500 when 'basketball' then 600 else 80 end, v.n
  from unnest(array['radebe', 'mahlaba', 'vanwyk', 'botha', 'mokoena', 'naidoo',
                    'rg-molehe', 'rg-theron', 'rg-sithebe', 'rg-coetsee', 'rg-vorster', 'rg-dladla',
                    'bk-motaung', 'bk-mnguni', 'bk-ledwaba', 'bk-daniels', 'bk-lesenyeho', 'bk-khuzwayo']) with ordinality v(slug, n)
  join public.fantasy_players p on p.slug = v.slug
on conflict (slug) do nothing;
update public.fantasy_cards set art = slug || '/v1' where art is null;

/* ---------- Access ---------- */

create or replace function private.arena_cards_on(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select case (select value from public.app_settings where key = 'fantasy_cards_state')
           when 'on' then true
           when 'admins' then exists (select 1 from public.profiles where id = p_user and role = 'admin')
           else false end;
$$;

create or replace function private.arena_cards_guard()
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v uuid := private.fantasy_guard();
begin
  if not private.arena_cards_on(v) then raise exception 'cards_closed' using errcode = 'P0001'; end if;
  return v;
end;
$$;

/* ---------- Points ---------- */

/** Arena Points a member can spend: daily rounds plus finished episodes, less what went into player stats and cards.
    Spending never touches fantasy_entries, so it never lowers a place on the table. */
create or replace function private.arena_points(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select greatest(0,
      coalesce((select sum(greatest(e.points, 0)) from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
                 where e.user_id = p_user and r.kind = 'league' and r.status = 'final'), 0)
    + coalesce((select sum(points) from public.fantasy_story_unlocks where user_id = p_user), 0)
    -- n steps cost 40 + 60 + ... = 10n(n + 3)
    - coalesce((select sum(10 * steps * (steps + 3)) from public.fantasy_story_stats where user_id = p_user), 0)
    - coalesce((select sum(paid) from public.fantasy_card_holders where user_id = p_user), 0))::integer;
$$;

/** What a member can spend on one sport's cards: what they scored in that sport and have not spent on its cards, and
    never more than their whole balance. Without this, a basketball score of 150 would buy football cards twice a day. */
create or replace function private.arena_card_points(p_user uuid, p_sport text)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select greatest(0, least(private.arena_points(p_user), floor(
      coalesce((select sum(greatest(e.points, 0)) from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
                 where e.user_id = p_user and r.kind = 'league' and r.status = 'final' and r.sport = p_sport), 0)
    - coalesce((select sum(h.paid) from public.fantasy_card_holders h join public.fantasy_players p on p.slug = h.card
                 where h.user_id = p_user and p.sport = p_sport), 0))))::integer;
$$;

/* ---------- The boost ---------- */

/** Fixed when the round locks and the five is written. */
create or replace function public.fantasy_entry_boosts()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.card_boosts := null;
  if new.user_id is not null and private.arena_cards_on(new.user_id)
     and exists (select 1 from public.fantasy_rounds where id = new.round_id and kind = 'league') then
    select jsonb_object_agg(c.slug, c.boost) into new.card_boosts
      from public.fantasy_card_holders h join public.fantasy_cards c on c.slug = h.card
     where h.user_id = new.user_id and c.slug = any (new.players) and c.boost > 0;
  end if;
  return new;
end;
$$;
create or replace trigger fantasy_entry_boosts before insert on public.fantasy_entries
  for each row execute function public.fantasy_entry_boosts();

/** The one card that adds most to a five, to one decimal. No row when no card counts. */
create or replace function private.fantasy_card_bonus(p_round uuid, p_minute integer, e public.fantasy_entries)
returns table (player text, bonus numeric) language sql stable security definer set search_path = public, pg_temp as $$
  select x.player, x.bonus from (
    select p.player, round(p.points * case when p.player = e.captain then 2 else 1 end * (e.card_boosts ->> p.player)::numeric, 1) bonus
      from private.fantasy_points_at(p_round, p_minute) p
     where e.card_boosts is not null and e.card_boosts ? p.player) x
   where x.bonus > 0 order by x.bonus desc, x.player limit 1;
$$;

create or replace function private.fantasy_entry_points(p_round uuid, p_minute integer, e public.fantasy_entries)
returns numeric language sql stable security definer set search_path = public, pg_temp as $$
  select private.fantasy_five_points(p_round, p_minute, e.players, e.captain)
       + coalesce((select bonus from private.fantasy_card_bonus(p_round, p_minute, e)), 0);
$$;

-- The three functions below are as they were, with the boost added.
create or replace function private.fantasy_score(p_round public.fantasy_rounds)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_end integer := private.fantasy_length(p_round.sport);
begin
  update public.fantasy_rounds
     set status = 'final', final_at = coalesce(final_at, now()),
         player_points = coalesce((select jsonb_object_agg(player, points) from private.fantasy_points_at(p_round.id, v_end)), '{}'::jsonb)
   where id = p_round.id;
  with ranked as (
    select e.id, private.fantasy_entry_points(p_round.id, v_end, e) pts from public.fantasy_entries e where e.round_id = p_round.id)
  update public.fantasy_entries e set points = ranked.pts, rank = (select count(*) + 1 from ranked o where o.pts > ranked.pts)
    from ranked where ranked.id = e.id;
  update public.fantasy_matchups m
     set a_points = (select points from public.fantasy_entries where round_id = p_round.id and user_id = m.a),
         b_points = (select points from public.fantasy_entries where round_id = p_round.id and user_id = m.b)
   where m.round_id = p_round.id;
end;
$$;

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
  perform private.fantasy_sport_guard(v.sport);
  v_minute := private.fantasy_minute(v);
  return private.fantasy_round_brief(v, v_user) || jsonb_build_object(
    'needs_engine', v_pending > 0,
    'now', now(),
    'corrections', coalesce((select jsonb_agg(jsonb_build_object('action', c.action, 'event', c.event, 'reason', c.reason, 'at', c.created_at) order by c.created_at desc)
      from public.fantasy_corrections c where c.round_id = v.id), '[]'::jsonb),
    'can_report', private.fantasy_can_report(v, v_user),
    'report', (select jsonb_build_object('message', d.message, 'status', d.status, 'reply', d.reply, 'at', d.created_at)
      from public.fantasy_reports d where d.round_id = v.id and d.user_id = v_user),
    'fixtures', (select jsonb_agg(jsonb_build_object('home', f.home, 'away', f.away,
        'home_score', s.h, 'away_score', s.a, 'events', s.ev) order by f.home)
      from public.fantasy_fixtures f
      left join lateral (
        select coalesce(sum(private.fantasy_worth(e.t)) filter (where (e.c = f.home) <> (e.t = 'own_goal')), 0) h,
               coalesce(sum(private.fantasy_worth(e.t)) filter (where (e.c = f.away) <> (e.t = 'own_goal')), 0) a,
               jsonb_agg(jsonb_build_object('m', e.m, 't', e.t, 'c', e.c, 'p', e.p, 'v', e.v) order by e.n)
                 filter (where e.t not in ('start', 'sixty', 'tackle', 'metres')) ev
          from rows from (jsonb_to_recordset(f.events) as (m integer, t text, c text, p text, v numeric)) with ordinality as e(m, t, c, p, v, n)
         where e.m <= v_minute) s on v_minute is not null and f.events is not null
     where f.round_id = v.id),
    'table', case when v_minute is null then '[]'::jsonb else coalesce((
      with pts as materialized (select * from private.fantasy_points_at(v.id, v_minute)),
      total as (select e.id, e.user_id, e.house, e.players, e.captain, b.player card, coalesce(b.bonus, 0) bonus,
                       (select coalesce(sum(p.points * case when p.player = e.captain then 2 else 1 end), 0) from pts p where p.player = any (e.players)) + coalesce(b.bonus, 0) points
                  from public.fantasy_entries e left join lateral private.fantasy_card_bonus(v.id, v_minute, e) b on true where e.round_id = v.id),
      ranked as (select *, rank() over (order by points desc) rank from total)
      select jsonb_agg(jsonb_build_object('rank', rank, 'name', private.fantasy_name(user_id, house), 'house', house, 'me', user_id is not distinct from v_user,
               'players', players, 'captain', captain, 'points', points, 'card', card, 'bonus', bonus) order by rank, user_id = v_user desc nulls last, private.fantasy_name(user_id, house))
        from ranked where rank <= 50 or user_id = v_user), '[]'::jsonb) end,
    'player_points', case when v_minute is null then '{}'::jsonb else coalesce((select jsonb_object_agg(player, points) from private.fantasy_points_at(v.id, v_minute)), '{}'::jsonb) end);
end;
$$;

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
  v_season := coalesce(v_last.season, (select max(season) from public.fantasy_rounds where kind = 'league' and sport = 'soccer'));
  return jsonb_build_object('needs_engine', v_pending > 0, 'now', now(), 'season', v_season,
    'name', (select name from public.leagues where id = p_league),
    'captain', (select owner_id = v_user from public.leagues where id = p_league),
    'next_at', (select min(locks_at) from public.fantasy_rounds where kind = 'league' and sport = 'soccer' and status = 'open'),
    'round', case when v_last.id is null then null else jsonb_build_object('id', v_last.id, 'number', v_last.number, 'status', v_last.status, 'minute', private.fantasy_minute(v_last)) end,
    'matchups', coalesce((select jsonb_agg(jsonb_build_object(
        'a', private.fantasy_name(m.a, null), 'b', private.fantasy_name(m.b, null), 'mine', m.a = v_user or coalesce(m.b = v_user, false),
        'a_me', m.a = v_user, 'b_me', coalesce(m.b = v_user, false),
        'a_points', coalesce(m.a_points, (select private.fantasy_entry_points(v_last.id, private.fantasy_minute(v_last), e) from public.fantasy_entries e where e.round_id = v_last.id and e.user_id = m.a)),
        'b_points', coalesce(m.b_points, (select private.fantasy_entry_points(v_last.id, private.fantasy_minute(v_last), e) from public.fantasy_entries e where e.round_id = v_last.id and e.user_id = m.b)))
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

/* ---------- What members use ---------- */

/** One card as the pages draw it. */
create or replace function private.arena_card(c public.fantasy_cards)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('slug', c.slug, 'tier', c.tier, 'price', c.price, 'boost', c.boost, 'edition', c.edition,
      'name', p.name, 'sport', p.sport, 'position', p.position, 'club', k.name)
    from public.fantasy_players p join public.fantasy_clubs k on k.slug = p.club where p.slug = c.slug;
$$;

create or replace function public.fantasy_my_cards()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_user uuid := private.arena_cards_guard();
begin
  return jsonb_build_object(
    'points', private.arena_points(v_user),
    'username', (select username from public.profiles where id = v_user),
    'spend', (select jsonb_object_agg(s, private.arena_card_points(v_user, s)) from unnest(array['soccer', 'rugby', 'basketball']) s
               where private.fantasy_can_play_sport(v_user, s)),
    'cards', coalesce((select jsonb_agg(private.arena_card(c) || jsonb_build_object(
          'left', c.edition - (select count(*) from public.fantasy_card_holders x where x.card = c.slug),
          'number', h.number, 'since', h.created_at) order by c.sort_order, c.slug)
        from public.fantasy_cards c left join public.fantasy_card_holders h on h.card = c.slug and h.user_id = v_user
       where c.art is not null and (c.active or h.number is not null)), '[]'::jsonb));
end;
$$;

/** Gives the lowest free number of a card. The caller holds the card's row. */
create or replace function private.arena_card_give(p_card public.fantasy_cards, p_user uuid, p_paid integer, p_by uuid)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v integer;
begin
  if exists (select 1 from public.fantasy_card_holders where user_id = p_user and card = p_card.slug) then raise exception 'card_owned' using errcode = 'P0001'; end if;
  select min(n) into v from generate_series(1, p_card.edition) n
   where not exists (select 1 from public.fantasy_card_holders h where h.card = p_card.slug and h.number = n);
  if v is null then raise exception 'card_gone' using errcode = 'P0001'; end if;
  insert into public.fantasy_card_holders (card, user_id, number, paid, given_by) values (p_card.slug, p_user, v, p_paid, p_by);
  return v;
end;
$$;

/** Unlocks a card with Arena Points. p_price is the price the member saw, so a change in between never charges more. */
create or replace function public.fantasy_unlock_card(p_card text, p_price integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid := private.arena_cards_guard(); c public.fantasy_cards; v_sport text; v_number integer;
begin
  -- The same lock as putting points into a Story Mode player, so one balance is never spent twice.
  perform pg_advisory_xact_lock(hashtext('story:' || v_user::text));
  select * into c from public.fantasy_cards where slug = p_card and active and art is not null for update;
  if not found then raise exception 'card_not_found' using errcode = 'P0001'; end if;
  select sport into v_sport from public.fantasy_players where slug = c.slug;
  perform private.fantasy_sport_guard(v_sport);
  if exists (select 1 from public.fantasy_card_holders where user_id = v_user and card = c.slug) then raise exception 'card_owned' using errcode = 'P0001'; end if;
  if p_price is distinct from c.price then raise exception 'card_price_changed' using errcode = 'P0001'; end if;
  if private.arena_card_points(v_user, v_sport) < c.price then raise exception 'card_not_enough_points' using errcode = 'P0001'; end if;
  v_number := private.arena_card_give(c, v_user, c.price, null);
  return jsonb_build_object('number', v_number, 'points', private.arena_points(v_user));
end;
$$;

/** The cards on a member's public profile, with their Arena Points. Signed-in members only, and nothing while cards are off. */
create or replace function public.fantasy_member_cards(p_username text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.arena_cards_on(auth.uid()) then return null; end if;
  select p.id into v_id from public.public_profiles p where p.username::text = lower(trim(p_username)) and p.username::text not like 'deleted-%';
  if v_id is null or not private.arena_cards_on(v_id) or not private.fantasy_can_play(v_id) then return null; end if;
  return jsonb_build_object('points', private.arena_points(v_id),
    'cards', coalesce((select jsonb_agg(private.arena_card(c) || jsonb_build_object('number', h.number, 'since', h.created_at) order by h.created_at desc)
      from public.fantasy_card_holders h join public.fantasy_cards c on c.slug = h.card where h.user_id = v_id and c.art is not null), '[]'::jsonb));
end;
$$;

/** The picture folders the app's server may sign links for, for a signed-in member. */
create or replace function public.fantasy_card_art(p_cards text[])
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_object_agg(slug, art), '{}'::jsonb) from public.fantasy_cards
   where slug = any (p_cards) and art is not null and auth.uid() is not null and private.arena_cards_on(auth.uid());
$$;

/** Whether to show cards to this member at all. */
create or replace function public.fantasy_cards_open()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null and private.arena_cards_on(auth.uid()) and private.fantasy_can_play(auth.uid());
$$;

/* ---------- Admin ---------- */

create or replace function public.fantasy_admin_cards()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_admin();
  return jsonb_build_object(
    'state', (select value from public.app_settings where key = 'fantasy_cards_state'),
    'cards', (select jsonb_agg(private.arena_card(c) || jsonb_build_object('active', c.active, 'ready', c.art is not null, 'art', c.art,
          'files', (select count(*) from storage.objects o where o.bucket_id = 'arena-cards' and o.name in (c.art || '/still.bin', c.art || '/card.bin', c.art || '/flat.bin')),
          'held', (select count(*) from public.fantasy_card_holders h where h.card = c.slug)) order by c.sort_order) from public.fantasy_cards c),
    'holders', coalesce((select jsonb_agg(jsonb_build_object('card', h.card, 'username', p.username::text, 'number', h.number, 'paid', h.paid,
          'given', h.given_by is not null, 'at', h.created_at) order by h.created_at desc)
        from (select * from public.fantasy_card_holders order by created_at desc limit 500) h join public.profiles p on p.id = h.user_id), '[]'::jsonb));
end;
$$;

create or replace function public.fantasy_admin_set_cards_state(p_state text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_admin();
  if p_state is null or p_state not in ('off', 'admins', 'on') then raise exception 'unknown_state'; end if;
  update public.app_settings set value = p_state where key = 'fantasy_cards_state';
  perform private.log_admin_action('fantasy_cards_state_changed', null, null, jsonb_build_object('to', p_state));
end;
$$;

/** Price, boost, how many exist, and whether it can be unlocked. Cards already held keep their number and what was paid. */
create or replace function public.fantasy_admin_set_card(p_card text, p_price integer, p_boost numeric, p_edition integer, p_active boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_admin();
  perform 1 from public.fantasy_cards where slug = p_card for update;
  if not found then raise exception 'card_not_found'; end if;
  if p_edition < (select coalesce(max(number), 0) from public.fantasy_card_holders where card = p_card) then raise exception 'edition_too_small'; end if;
  update public.fantasy_cards set price = p_price, boost = p_boost, edition = p_edition, active = p_active where slug = p_card;
  perform private.log_admin_action('fantasy_card_changed', null, p_card,
    jsonb_build_object('price', p_price, 'boost', p_boost, 'edition', p_edition, 'active', p_active));
end;
$$;

/** Gives a card free, or takes one back. Points paid for it go back to the member. They are told either way. */
create or replace function public.fantasy_admin_set_card_holder(p_username text, p_card text, p_on boolean, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.profiles; c public.fantasy_cards; h public.fantasy_card_holders; v_name text; v_reason text := trim(coalesce(p_reason, ''));
begin
  perform private.fantasy_admin();
  p := private.fantasy_find_member(p_username);
  if char_length(v_reason) not between 5 and 200 then raise exception 'reason_length'; end if;
  select * into c from public.fantasy_cards where slug = p_card and art is not null for update;
  if not found then raise exception 'card_not_found'; end if;
  select name into v_name from public.fantasy_players where slug = p_card;
  if p_on then
    perform private.arena_card_give(c, p.id, 0, auth.uid());
    perform private.fantasy_note(p.id, format('You have a new card: %s', v_name), v_reason);
  else
    delete from public.fantasy_card_holders where user_id = p.id and card = p_card returning * into h;
    if not found then raise exception 'card_not_held'; end if;
    perform private.fantasy_note(p.id, format('Your %s card was taken back', v_name),
      v_reason || case when h.paid > 0 then format(' Your %s Arena Points are back in your balance.', h.paid) else '' end);
  end if;
  perform private.log_admin_action('fantasy_card_holder_changed', p.id, p_card, jsonb_build_object('on', p_on, 'reason', v_reason));
end;
$$;

/* ---------- Leaving, and a member's own data ---------- */

/** A deleted account keeps no cards. Its numbers can go to somebody else. */
create or replace function public.fantasy_cards_on_anonymise()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.username::text like 'deleted-%' and old.username::text not like 'deleted-%' then
    delete from public.fantasy_card_holders where user_id = new.id;
  end if;
  return new;
end;
$$;
create or replace trigger fantasy_cards_on_anonymise after update of username on public.profiles
  for each row execute function public.fantasy_cards_on_anonymise();

create or replace function private.fantasy_export()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('fantasy_arena', jsonb_build_object(
    'early_access_since', (select created_at from public.fantasy_access where user_id = auth.uid()),
    'kept_out', (select jsonb_build_object('since', created_at, 'reason', reason) from public.fantasy_blocks where user_id = auth.uid()),
    'squads', coalesce((select jsonb_agg(jsonb_build_object('sport', sport, 'players', players, 'captain', captain, 'updated_at', updated_at) order by sport)
      from public.fantasy_squads where user_id = auth.uid()), '[]'::jsonb),
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('sport', r.sport, 'kind', r.kind, 'season', r.season, 'number', r.number, 'kick_off', r.locks_at,
        'players', e.players, 'captain', e.captain, 'points', e.points, 'rank', e.rank) order by r.locks_at)
      from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id where e.user_id = auth.uid()), '[]'::jsonb),
    'cups', coalesce((select jsonb_agg(jsonb_build_object('number', c.number, 'starts_at', c.starts_at, 'players', e.players, 'captain', e.captain) order by c.starts_at)
      from public.fantasy_cup_entries e join public.fantasy_cups c on c.id = e.cup_id where e.user_id = auth.uid()), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(jsonb_build_object('sport', r.sport, 'kind', r.kind, 'number', r.number, 'message', d.message, 'status', d.status, 'reply', d.reply, 'sent_at', d.created_at) order by d.created_at)
      from public.fantasy_reports d join public.fantasy_rounds r on r.id = d.round_id where d.user_id = auth.uid()), '[]'::jsonb),
    'badges', coalesce((select jsonb_agg(jsonb_build_object('badge', badge, 'earned_at', earned_at) order by earned_at) from public.fantasy_badges where user_id = auth.uid()), '[]'::jsonb),
    'cards', coalesce((select jsonb_agg(jsonb_build_object('card', card, 'number', number, 'points_paid', paid, 'since', created_at) order by created_at)
      from public.fantasy_card_holders where user_id = auth.uid()), '[]'::jsonb)));
$$;

/* ---------- Who may call what ---------- */

revoke all on function private.arena_cards_on(uuid), private.arena_cards_guard(), private.arena_card_points(uuid, text),
  private.fantasy_card_bonus(uuid, integer, public.fantasy_entries), private.fantasy_entry_points(uuid, integer, public.fantasy_entries),
  private.arena_card(public.fantasy_cards), private.arena_card_give(public.fantasy_cards, uuid, integer, uuid)
  from public, anon, authenticated;
revoke all on function public.fantasy_entry_boosts(), public.fantasy_cards_on_anonymise() from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array['fantasy_my_cards()', 'fantasy_unlock_card(text, integer)', 'fantasy_member_cards(text)', 'fantasy_card_art(text[])',
    'fantasy_cards_open()', 'fantasy_admin_cards()', 'fantasy_admin_set_cards_state(text)',
    'fantasy_admin_set_card(text, integer, numeric, integer, boolean)', 'fantasy_admin_set_card_holder(text, text, boolean, text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

/* ---------- Private pictures ---------- */
-- No policy for members: the app's server signs links after public.fantasy_card_art(). The files are scrambled, so one that is
-- saved from the browser does not open as a picture.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('arena-cards', 'arena-cards', false, 5242880, array['application/octet-stream'])
on conflict (id) do update set public = false;

-- Admins put the files in from Admin > Fantasy Arena > Trading cards. Nobody else reads or writes them directly.
drop policy if exists arena_cards_admin_all on storage.objects;
create policy arena_cards_admin_all on storage.objects for all to authenticated
  using (bucket_id = 'arena-cards' and public.is_admin())
  with check (bucket_id = 'arena-cards' and public.is_admin());

/* ---------- Paperwork ---------- */

insert into public.legal_review_items (title, area, detail, source_ref, priority, sort_order)
select v.title, 'Fantasy Arena', v.detail, 'docs/legal-changelog.md', 'high', v.n
  from (values
  ('Trading cards earned with Arena Points', 'Numbered picture cards of invented players, unlocked with points scored in daily rounds. A card adds 5% to that player''s points for its holder in daily rounds only. No money, no buying, selling or swapping. The owner cleared this on 26 Dec 2026. File counsel''s note here.', 20),
  ('Buying and selling cards, before it opens', 'Shown only as "coming soon", with no price, date or promise of value. A card with a boost that can be bought is a paid advantage. The rules, ages, payments and tax need counsel before this opens.', 21)
  ) v(title, detail, n)
where not exists (select 1 from public.legal_review_items i where i.title = v.title);

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Fantasy Arena: trading cards',
       'Rare cards unlocked with Arena Points: 18 at launch, one star per club. 80, 500 or 600 points by sport and a 5% boost in daily rounds (owner approved on 26 Dec 2026). All 18 are made. Ships off in Admin > Fantasy Arena. The owner opens them with the Arena on Monday 28 December. Terms and Privacy wording: PR 899.',
       'feature', 'in_progress', 'high', 90,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Fantasy Arena: trading cards');
