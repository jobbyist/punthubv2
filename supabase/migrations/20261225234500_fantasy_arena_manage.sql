-- Fantasy Arena: everything an admin needs to run it (owner, 25 Dec 2026): season dates, single rounds, sprints and the cup
-- on or off, squads, clubs and players, badges, Mini-Leagues, one member kept out, messages to players, and the checks
-- before it opens to everyone. Story Mode and Face-Off have their own switches. Every change is written to admin_actions.

insert into public.app_settings (key, value) values ('fantasy_sprint_on', 'true'), ('fantasy_cup_on', 'true')
on conflict (key) do nothing;

/* ---------- Keeping one member out ---------- */

-- Once the Arena is open to everyone, taking somebody off a list no longer keeps them out. This does, without a ban.
create table if not exists public.fantasy_blocks (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 5 and 200),
  blocked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists fantasy_blocks_blocked_by_idx on public.fantasy_blocks(blocked_by);
alter table public.fantasy_blocks enable row level security;
revoke all on public.fantasy_blocks from anon, authenticated;
create policy fantasy_blocks_own on public.fantasy_blocks for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

/** 18+, human, in good standing, not on a break and not kept out; then admin, added by hand, in a group, or open to all. */
create or replace function private.fantasy_can_play(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.profiles p
     where p.id = p_user
       and p.is_18_attested
       and not p.is_ai_participant
       and not p.is_banned
       and not p.responsible_play_locked
       and (p.suspended_until is null or p.suspended_until <= now())
       and not exists (select 1 from public.fantasy_blocks b where b.user_id = p.id)
       and (p.role = 'admin'
            or private.fantasy_setting('fantasy_arena_open')
            or exists (select 1 from public.fantasy_access a where a.user_id = p.id)
            or exists (select 1 from unnest(private.fantasy_groups(p)) g where private.fantasy_setting('fantasy_early_' || g)))
  );
$$;

/** A deleted account is no longer kept out: there is nobody left to keep out. */
create or replace function public.fantasy_blocks_on_anonymise()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.username::text like 'deleted-%' and old.username::text not like 'deleted-%' then
    delete from public.fantasy_blocks where user_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.fantasy_blocks_on_anonymise() from public, anon, authenticated;
create or replace trigger fantasy_blocks_on_anonymise after update of username on public.profiles
  for each row execute function public.fantasy_blocks_on_anonymise();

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
    'badges', coalesce((select jsonb_agg(jsonb_build_object('badge', badge, 'earned_at', earned_at) order by earned_at) from public.fantasy_badges where user_id = auth.uid()), '[]'::jsonb)));
$$;

/* ---------- What the pages read ---------- */

/** Whether the Arena is open to every member. The public page asks, so guests can be told to join instead of to wait. */
create or replace function public.fantasy_is_open()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select private.fantasy_setting('fantasy_arena_open');
$$;

create or replace function public.fantasy_my_access()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with me as (select auth.uid() is not null and private.fantasy_can_play(auth.uid()) and private.mfa_ok() ok)
  select jsonb_build_object('can_play', me.ok, 'paused', private.fantasy_paused(), 'everyone', private.fantasy_setting('fantasy_arena_open'),
    'sprints', private.fantasy_setting('fantasy_sprint_on'), 'cups', private.fantasy_setting('fantasy_cup_on'),
    'sports', case when me.ok then (select jsonb_agg(s order by n) from (values (1, 'soccer'), (2, 'rugby'), (3, 'basketball')) x(n, s)
                                     where private.fantasy_can_play_sport(auth.uid(), s)) else '[]'::jsonb end)
    from me;
$$;

/* A contest that is switched off takes nobody new. One that people already joined still plays, and admins can still run a test. */
create or replace function private.fantasy_contest_guard()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.user_id is null or private.is_admin() then return new; end if;
  if tg_table_name = 'fantasy_cup_entries' then
    if not private.fantasy_setting('fantasy_cup_on') then raise exception 'contest_off'; end if;
  elsif not private.fantasy_setting('fantasy_sprint_on')
        and exists (select 1 from public.fantasy_rounds where id = new.round_id and kind = 'sprint') then
    raise exception 'contest_off';
  end if;
  return new;
end;
$$;
revoke all on function private.fantasy_contest_guard() from public, anon, authenticated;
create or replace trigger fantasy_contest_guard before insert on public.fantasy_entries
  for each row execute function private.fantasy_contest_guard();
create or replace trigger fantasy_contest_guard before insert on public.fantasy_cup_entries
  for each row execute function private.fantasy_contest_guard();

/* ---------- Helpers ---------- */

create or replace function private.fantasy_note(p_user uuid, p_title text, p_message text)
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into public.notifications (title, message, category, target_url, audience, recipient_id, published_at, created_by)
  select p_title, p_message, 'fantasy', '/fantasy-arena/play', 'all', p_user, now(), auth.uid() where p_user is not null;
$$;
revoke all on function private.fantasy_note(uuid, text, text) from public, anon, authenticated;

create or replace function private.fantasy_known_sport(p_sport text)
returns void language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_sport is null or p_sport not in ('soccer', 'rugby', 'basketball') then raise exception 'unknown_sport'; end if;
end;
$$;
revoke all on function private.fantasy_known_sport(text) from public, anon, authenticated;

/** Whether anybody but an admin has played this sport. Results that members played are never cleared. */
create or replace function private.fantasy_members_played(p_sport text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id join public.profiles p on p.id = e.user_id
                  where r.sport = p_sport and p.role <> 'admin')
      or (p_sport = 'soccer' and exists (select 1 from public.fantasy_cup_entries e join public.profiles p on p.id = e.user_id where p.role <> 'admin'));
$$;
revoke all on function private.fantasy_members_played(text) from public, anon, authenticated;

create or replace function private.fantasy_clear_tests(p_sport text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if private.fantasy_members_played(p_sport) then raise exception 'members_played'; end if;
  delete from public.fantasy_badges b using public.fantasy_rounds r where r.id = b.round_id and r.sport = p_sport;
  if p_sport = 'soccer' then delete from public.fantasy_cups; end if;
  delete from public.fantasy_rounds where sport = p_sport;
end;
$$;
revoke all on function private.fantasy_clear_tests(text) from public, anon, authenticated;

/* ---------- Contests, seasons and rounds ---------- */

create or replace function public.fantasy_admin_set_contest(p_kind text, p_on boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_admin();
  if p_kind is null or p_kind not in ('sprint', 'cup') or p_on is null then raise exception 'unknown_contest'; end if;
  update public.app_settings set value = p_on::text, updated_at = now(), updated_by = auth.uid() where key = 'fantasy_' || p_kind || '_on';
  perform private.log_admin_action('fantasy_contest_changed', null, p_kind, jsonb_build_object('on', p_on));
end;
$$;

/** Takes out every result of a sport that only admins have played, so members start clean. */
create or replace function public.fantasy_admin_clear_tests(p_sport text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_admin();
  perform private.fantasy_known_sport(p_sport);
  perform pg_advisory_xact_lock(hashtext('fantasy_advance'));
  perform private.fantasy_clear_tests(p_sport);
  perform private.log_admin_action('fantasy_tests_cleared', null, p_sport, '{}'::jsonb);
end;
$$;

/**
 * Starts a season of ten daily rounds on the date and at the time given. Rounds of the current season that have not started
 * are dropped; the ones played keep their results. It works while the sport is paused, so a season can be made ready first.
 */
create or replace function public.fantasy_admin_start_season(p_sport text, p_first timestamptz, p_clear_tests boolean default false)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_season integer; v_made timestamptz;
begin
  perform private.fantasy_admin();
  perform private.fantasy_known_sport(p_sport);
  if p_first is null or p_first < now() + interval '5 minutes' or p_first > now() + interval '60 days' then raise exception 'bad_time'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_advance'));
  perform private.fantasy_advance();
  if exists (select 1 from public.fantasy_rounds where sport = p_sport and kind = 'league' and status = 'locked') then raise exception 'round_playing'; end if;
  if p_clear_tests then
    perform private.fantasy_clear_tests(p_sport);
  else
    delete from public.fantasy_rounds where sport = p_sport and kind = 'league' and status = 'open';
  end if;
  perform private.fantasy_new_season(p_sport);
  select max(season) into v_season from public.fantasy_rounds where sport = p_sport and kind = 'league';
  select min(locks_at) into v_made from public.fantasy_rounds where sport = p_sport and kind = 'league' and season = v_season;
  update public.fantasy_rounds set locks_at = locks_at + (p_first - v_made) where sport = p_sport and kind = 'league' and season = v_season;
  perform private.log_admin_action('fantasy_season_started', null, p_sport,
    jsonb_build_object('season', v_season, 'first', p_first, 'tests_cleared', p_clear_tests));
  return v_season;
end;
$$;

/** Moves a contest that has not started. A daily round can take the rest of its season with it; a cup moves whole. */
create or replace function public.fantasy_admin_move_round(p_round uuid, p_at timestamptz, p_rest boolean default false)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.fantasy_rounds; v_by interval;
begin
  perform private.fantasy_admin();
  perform pg_advisory_xact_lock(hashtext('fantasy_advance'));
  select * into r from public.fantasy_rounds where id = p_round for update;
  if r.id is null then raise exception 'round_not_found'; end if;
  if r.status <> 'open' or (r.kind = 'cup' and (r.stage <> 1 or (select status from public.fantasy_cups where id = r.cup_id) <> 'open')) then
    raise exception 'round_started';
  end if;
  if p_at is null or p_at < now() + interval '2 minutes' or p_at > now() + interval '60 days' then raise exception 'bad_time'; end if;
  v_by := p_at - r.locks_at;
  if r.kind = 'cup' then
    update public.fantasy_rounds set locks_at = locks_at + v_by where cup_id = r.cup_id;
    update public.fantasy_cups set starts_at = starts_at + v_by where id = r.cup_id;
  elsif r.kind = 'sprint' then
    if exists (select 1 from public.fantasy_rounds where sport = r.sport and kind = 'sprint' and locks_at = p_at and id <> r.id) then raise exception 'round_order'; end if;
    update public.fantasy_rounds set locks_at = p_at where id = r.id;
  else
    if exists (select 1 from public.fantasy_rounds o where o.sport = r.sport and o.kind = 'league' and o.season = r.season
                and ((o.number < r.number and o.locks_at >= p_at) or (not coalesce(p_rest, false) and o.number > r.number and o.locks_at <= p_at))) then
      raise exception 'round_order';
    end if;
    update public.fantasy_rounds set locks_at = locks_at + v_by
     where sport = r.sport and kind = 'league' and season = r.season and status = 'open' and (id = r.id or (p_rest and number > r.number));
  end if;
  perform private.log_admin_action('fantasy_round_moved', null, r.id::text,
    jsonb_build_object('sport', r.sport, 'kind', r.kind, 'number', r.number, 'from', r.locks_at, 'to', p_at, 'rest', coalesce(p_rest, false)));
end;
$$;

/** Calls off a contest that has not started. Everyone who joined a sprint or cup is told. */
create or replace function public.fantasy_admin_cancel_round(p_round uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.fantasy_rounds; v_user uuid;
begin
  perform private.fantasy_admin();
  perform pg_advisory_xact_lock(hashtext('fantasy_advance'));
  select * into r from public.fantasy_rounds where id = p_round for update;
  if r.id is null then raise exception 'round_not_found'; end if;
  if r.status <> 'open' or (r.kind = 'cup' and (select status from public.fantasy_cups where id = r.cup_id) <> 'open') then raise exception 'round_started'; end if;
  for v_user in select user_id from public.fantasy_entries where round_id = r.id and user_id is not null
                union select user_id from public.fantasy_cup_entries where cup_id = r.cup_id and user_id is not null loop
    perform private.fantasy_note(v_user, format('Your %s was called off', case r.kind when 'league' then 'round' else r.kind end),
      'It will not be played. Your squad is safe, and you can join the next one in the Arena.');
  end loop;
  if r.kind = 'cup' then delete from public.fantasy_cups where id = r.cup_id;
  else delete from public.fantasy_rounds where id = r.id; end if;
  perform private.log_admin_action('fantasy_round_cancelled', null, r.id::text,
    jsonb_build_object('sport', r.sport, 'kind', r.kind, 'season', r.season, 'number', r.number, 'was_at', r.locks_at));
end;
$$;

/* ---------- Members ---------- */

create or replace function private.fantasy_find_member(p_username text)
returns public.profiles language plpgsql stable security definer set search_path = public, pg_temp as $$
declare p public.profiles;
begin
  select * into p from public.profiles where lower(username::text) = lower(ltrim(trim(p_username), '@')) and username::text not like 'deleted-%';
  if p.id is null then raise exception 'member_not_found'; end if;
  if p.is_ai_participant then raise exception 'ai_profile'; end if;
  return p;
end;
$$;
revoke all on function private.fantasy_find_member(text) from public, anon, authenticated;

/** Keeps a member out of the Arena, or lets them back in. They are told why. Results they already have stay. */
create or replace function public.fantasy_admin_set_block(p_username text, p_on boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.profiles; v_reason text := trim(coalesce(p_reason, ''));
begin
  perform private.fantasy_admin();
  p := private.fantasy_find_member(p_username);
  if p.role = 'admin' then raise exception 'is_admin'; end if;
  if p_on then
    if char_length(v_reason) not between 5 and 200 then raise exception 'reason_length'; end if;
    insert into public.fantasy_blocks (user_id, reason, blocked_by) values (p.id, v_reason, auth.uid())
    on conflict (user_id) do update set reason = excluded.reason, blocked_by = excluded.blocked_by, created_at = now();
    delete from public.fantasy_entries e using public.fantasy_rounds r where r.id = e.round_id and r.status = 'open' and e.user_id = p.id;
    delete from public.fantasy_cup_entries e using public.fantasy_cups c where c.id = e.cup_id and c.status = 'open' and e.user_id = p.id;
    perform private.fantasy_note(p.id, 'You can''t play Fantasy Arena for now', v_reason);
  else
    delete from public.fantasy_blocks where user_id = p.id;
    if not found then return; end if;
    perform private.fantasy_note(p.id, 'You can play Fantasy Arena again', 'Your access is back. Your squad is where you left it.');
  end if;
  perform private.log_admin_action('fantasy_member_blocked', p.id, null, jsonb_build_object('on', p_on, 'reason', nullif(v_reason, '')));
end;
$$;

/** Takes out one saved squad. The member is told why and can build a new one. */
create or replace function public.fantasy_admin_remove_squad(p_user uuid, p_sport text, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_reason text := trim(coalesce(p_reason, ''));
begin
  perform private.fantasy_admin();
  perform private.fantasy_known_sport(p_sport);
  if char_length(v_reason) not between 5 and 200 then raise exception 'reason_length'; end if;
  delete from public.fantasy_squads where user_id = p_user and sport = p_sport;
  if not found then raise exception 'squad_not_found'; end if;
  delete from public.fantasy_entries e using public.fantasy_rounds r
   where r.id = e.round_id and r.status = 'open' and r.sport = p_sport and e.user_id = p_user;
  if p_sport = 'soccer' then
    delete from public.fantasy_cup_entries e using public.fantasy_cups c where c.id = e.cup_id and c.status = 'open' and e.user_id = p_user;
  end if;
  perform private.fantasy_note(p_user, 'Your Arena squad was removed', v_reason || ' You can build a new one now.');
  perform private.log_admin_action('fantasy_squad_removed', p_user, p_sport, jsonb_build_object('reason', v_reason));
end;
$$;

/** Gives a badge by hand or takes one back. */
create or replace function public.fantasy_admin_set_badge(p_username text, p_badge text, p_on boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.profiles;
begin
  perform private.fantasy_admin();
  p := private.fantasy_find_member(p_username);
  if p_badge is null or p_badge not in ('debut', 'squad_goals', 'centurion', 'ton_up', 'half_century', 'grand_master', 'streak_master', 'tactician',
      'captains_call', 'survivor', 'arena_legend', 'triple_threat') then raise exception 'unknown_badge'; end if;
  if p_on then insert into public.fantasy_badges (user_id, badge) values (p.id, p_badge) on conflict do nothing;
  else delete from public.fantasy_badges where user_id = p.id and badge = p_badge; end if;
  if not found then raise exception 'badge_unchanged'; end if;
  perform private.log_admin_action('fantasy_badge_changed', p.id, p_badge, jsonb_build_object('on', p_on));
end;
$$;

create or replace function public.fantasy_admin_set_league(p_league uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_admin();
  if p_on is null then raise exception 'on_missing'; end if;
  update public.fantasy_leagues set active = p_on where league_id = p_league;
  if not found then raise exception 'league_not_found'; end if;
  perform private.log_admin_action('fantasy_league_changed', null, p_league::text, jsonb_build_object('on', p_on));
end;
$$;

/** Puts one message in the notifications of everyone who can play, or of everyone with a squad. Returns how many got it. */
create or replace function public.fantasy_admin_message(p_to text, p_title text, p_message text)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_title text := trim(coalesce(p_title, '')); v_message text := trim(coalesce(p_message, '')); v_sent integer;
begin
  perform private.fantasy_admin();
  if p_to is null or p_to not in ('everyone', 'squads') then raise exception 'unknown_group'; end if;
  if char_length(v_title) not between 3 and 80 or char_length(v_message) not between 10 and 400 then raise exception 'message_length'; end if;
  insert into public.notifications (title, message, category, target_url, audience, recipient_id, published_at, created_by)
  select v_title, v_message, 'fantasy', '/fantasy-arena/play', 'all', p.id, now(), auth.uid()
    from public.profiles p
   where not p.is_ai_participant and private.fantasy_can_play(p.id)
     and (p_to = 'everyone' or exists (select 1 from public.fantasy_squads s where s.user_id = p.id));
  get diagnostics v_sent = row_count;
  perform private.log_admin_action('fantasy_message_sent', null, p_to, jsonb_build_object('title', v_title, 'members', v_sent));
  return v_sent;
end;
$$;

/* ---------- Clubs and players ---------- */

create or replace function public.fantasy_admin_set_club(p_slug text, p_name text, p_code text, p_city text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old public.fantasy_clubs;
begin
  perform private.fantasy_admin();
  select * into v_old from public.fantasy_clubs where slug = p_slug;
  if v_old.slug is null then raise exception 'club_not_found'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 3 and 30 or trim(coalesce(p_code, '')) !~ '^[A-Za-z]{2,4}$'
     or char_length(trim(coalesce(p_city, ''))) not between 2 and 30 then raise exception 'club_invalid'; end if;
  update public.fantasy_clubs set name = trim(p_name), short_code = upper(trim(p_code)), city = trim(p_city) where slug = p_slug;
  perform private.log_admin_action('fantasy_club_changed', null, p_slug, jsonb_build_object(
    'from', jsonb_build_object('name', v_old.name, 'code', v_old.short_code, 'city', v_old.city),
    'to', jsonb_build_object('name', trim(p_name), 'code', upper(trim(p_code)), 'city', trim(p_city))));
end;
$$;

/** A new price counts from the next time somebody saves a squad. Squads already saved keep playing. */
create or replace function public.fantasy_admin_set_player(p_slug text, p_name text, p_price integer, p_shirt integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old public.fantasy_players;
begin
  perform private.fantasy_admin();
  select * into v_old from public.fantasy_players where slug = p_slug;
  if v_old.slug is null then raise exception 'player_not_found'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 3 and 30 or p_price is null or p_price not between 1 and 60
     or p_shirt is null or p_shirt not between 0 and 99 then raise exception 'player_invalid'; end if;
  if exists (select 1 from public.fantasy_players where club = v_old.club and shirt = p_shirt and slug <> p_slug) then raise exception 'shirt_taken'; end if;
  update public.fantasy_players set name = trim(p_name), price = p_price, shirt = p_shirt where slug = p_slug;
  perform private.log_admin_action('fantasy_player_changed', null, p_slug, jsonb_build_object(
    'from', jsonb_build_object('name', v_old.name, 'price', v_old.price, 'shirt', v_old.shirt),
    'to', jsonb_build_object('name', trim(p_name), 'price', p_price, 'shirt', p_shirt)));
end;
$$;

/* ---------- One read for the whole page ---------- */

create or replace function public.fantasy_admin_manage()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_admin();
  return jsonb_build_object(
    'sprints', private.fantasy_setting('fantasy_sprint_on'),
    'cups', private.fantasy_setting('fantasy_cup_on'),
    'open', private.fantasy_setting('fantasy_arena_open'),
    'reach', jsonb_build_object(
      'everyone', (select count(*) from public.profiles p where not p.is_ai_participant and private.fantasy_can_play(p.id)),
      'squads', (select count(distinct s.user_id) from public.fantasy_squads s where private.fantasy_can_play(s.user_id))),
    'weekly_predictors', (select count(distinct d.user_id) from public.predictions d join public.profiles p on p.id = d.user_id
                           where d.created_at > now() - interval '7 days' and not p.is_ai_participant and p.role <> 'admin'),
    'seasons', (select jsonb_agg(jsonb_build_object('sport', s, 'state', private.fantasy_sport_state(s), 'season', x.season, 'rounds', x.rounds, 'played', x.played,
          'first_at', x.first_at, 'last_at', x.last_at, 'members_played', private.fantasy_members_played(s),
          'results', (select count(*) from public.fantasy_rounds r where r.sport = s and r.status = 'final'),
          'no_portrait', (select count(*) from public.fantasy_players p where p.sport = s and p.active and p.portrait is null)) order by n)
        from (values (1, 'soccer'), (2, 'rugby'), (3, 'basketball')) v(n, s)
        left join lateral (select r.season, count(*) rounds, count(*) filter (where r.status <> 'open') played, min(r.locks_at) first_at, max(r.locks_at) last_at
                             from public.fantasy_rounds r where r.kind = 'league' and r.sport = v.s
                              and r.season = (select max(season) from public.fantasy_rounds where kind = 'league' and sport = v.s) group by r.season) x on true),
    'upcoming', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'sport', r.sport, 'kind', r.kind, 'season', r.season, 'number', r.number, 'locks_at', r.locks_at,
          'joined', case when r.kind = 'cup' then (select count(*) from public.fantasy_cup_entries e where e.cup_id = r.cup_id)
                         else (select count(*) from public.fantasy_entries e where e.round_id = r.id) end) order by r.locks_at)
        from public.fantasy_rounds r where r.status = 'open' and coalesce(r.stage, 1) = 1), '[]'::jsonb),
    'clubs', (select jsonb_agg(jsonb_build_object('slug', slug, 'sport', sport, 'name', name, 'code', short_code, 'city', city) order by sort_order) from public.fantasy_clubs),
    'players', (select jsonb_agg(jsonb_build_object('slug', p.slug, 'club', p.club, 'name', p.name, 'position', p.position, 'price', p.price, 'shirt', p.shirt,
          'portrait', p.portrait is not null,
          'picked', (select count(*) from public.fantasy_squads s where p.slug = any (s.players))) order by p.shirt)
        from public.fantasy_players p where p.active),
    'squads', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'username', p.username::text, 'name', p.display_name, 'sport', s.sport,
          'players', s.players, 'captain', s.captain, 'updated_at', s.updated_at, 'can_play', private.fantasy_can_play_sport(s.user_id, s.sport),
          'played', (select count(*) from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
                      where e.user_id = s.user_id and r.sport = s.sport and r.status = 'final')) order by s.updated_at desc)
        from (select * from public.fantasy_squads order by updated_at desc limit 200) s join public.profiles p on p.id = s.user_id), '[]'::jsonb),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('username', p.username::text, 'name', p.display_name, 'reason', b.reason, 'at', b.created_at) order by b.created_at desc)
        from public.fantasy_blocks b join public.profiles p on p.id = b.user_id), '[]'::jsonb),
    'badges', coalesce((select jsonb_object_agg(badge, n) from (select badge, count(*) n from public.fantasy_badges group by badge) x), '{}'::jsonb),
    'leagues', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'on', f.active, 'since', f.created_at,
          'members', (select count(*) from public.league_members m where m.league_id = l.id and m.left_at is null)) order by f.created_at desc)
        from public.fantasy_leagues f join public.leagues l on l.id = f.league_id), '[]'::jsonb),
    'legal', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'status', i.status, 'priority', i.priority) order by i.sort_order, i.title)
        from public.legal_review_items i where i.area = 'Fantasy Arena'), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'action', a.action, 'target', a.target, 'member', m.username::text, 'detail', a.detail, 'at', a.created_at,
          'by', b.username::text) order by a.id desc)
        from (select * from public.admin_actions where action like 'fantasy\_%' order by id desc limit 40) a
        left join public.profiles b on b.id = a.admin_id left join public.profiles m on m.id = a.target_user), '[]'::jsonb));
end;
$$;

/* ---------- Who may call what ---------- */

revoke all on function public.fantasy_is_open() from public;
grant execute on function public.fantasy_is_open() to anon, authenticated;
revoke all on function public.fantasy_admin_set_contest(text, boolean), public.fantasy_admin_clear_tests(text),
  public.fantasy_admin_start_season(text, timestamptz, boolean), public.fantasy_admin_move_round(uuid, timestamptz, boolean),
  public.fantasy_admin_cancel_round(uuid), public.fantasy_admin_set_block(text, boolean, text), public.fantasy_admin_remove_squad(uuid, text, text),
  public.fantasy_admin_set_badge(text, text, boolean), public.fantasy_admin_set_league(uuid, boolean), public.fantasy_admin_message(text, text, text),
  public.fantasy_admin_set_club(text, text, text, text), public.fantasy_admin_set_player(text, text, integer, integer), public.fantasy_admin_manage()
  from public, anon;
grant execute on function public.fantasy_admin_set_contest(text, boolean), public.fantasy_admin_clear_tests(text),
  public.fantasy_admin_start_season(text, timestamptz, boolean), public.fantasy_admin_move_round(uuid, timestamptz, boolean),
  public.fantasy_admin_cancel_round(uuid), public.fantasy_admin_set_block(text, boolean, text), public.fantasy_admin_remove_squad(uuid, text, text),
  public.fantasy_admin_set_badge(text, text, boolean), public.fantasy_admin_set_league(uuid, boolean), public.fantasy_admin_message(text, text, text),
  public.fantasy_admin_set_club(text, text, text, text), public.fantasy_admin_set_player(text, text, integer, integer), public.fantasy_admin_manage()
  to authenticated;

/* ---------- The questions for counsel, now in Admin > Attorney reviews and beside the launch switch ---------- */

insert into public.legal_review_items (title, area, detail, source_ref, priority, sort_order)
select v.title, 'Fantasy Arena', v.detail, 'docs/legal-changelog.md', v.priority, v.n
  from (values
  (1, 'Free simulated game: is a licence needed?', 'Free to play, invented clubs and players, results made by our own match engine, only places and badges to win. The owner decided on 25 Dec 2026 that no licence is needed. Counsel to confirm.', 'high'),
  (2, 'Changing rules or results during a season', 'An admin can correct a finished result, with a reason players see, and can move, call off or restart rounds. Counsel to check the Terms wording.', 'medium'),
  (3, 'Showing names, squads and points to other players', 'Other players see a display name, five and points. Counsel to check the privacy notice.', 'medium'),
  (4, 'Keeping played rounds after an account is deleted', 'Played rounds stay without the name. Counsel to confirm this is enough.', 'medium'),
  (5, 'Afrikaans legal wording', 'A first-language Afrikaans speaker has not read the Fantasy Arena wording yet.', 'low')) v(n, title, detail, priority)
 where not exists (select 1 from public.legal_review_items i where i.title = v.title);

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-28-fantasy-arena-open', now(), '/privacy'),
  ('terms', '2026-12-28-fantasy-arena-open', now(), '/terms')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Fantasy Arena: every control in Admin, and ready to open to members',
       'Season dates, moving and calling off rounds, sprint and cup switches, clearing test results, squads, keeping a member out, badges, Mini-Leagues, clubs and players, messages to players, launch checks with the questions for counsel, and a log of changes. The public page invites guests to join once the Arena is open to everyone. Story Mode and Face-Off have their own switches.',
       'feature', 'in_progress', 'high', 80, 1400
 where not exists (select 1 from public.platform_implementation_tasks where title = 'Fantasy Arena: every control in Admin, and ready to open to members');
