-- Fantasy Arena pilot, database (owner approved the order, prices and screens, 25 Dec 2026).
-- Story Mode: seasons, episodes, versions, a member's runs, unlocks and stat steps.
-- Face-Off: member against member, six moments, secret calls, entries paid with credits and returned when due.
--
-- SHIPS SWITCHED OFF: fantasy_story_enabled and fantasy_faceoff_enabled are 'false'. Until then only admins get past
-- private.arena_pilot_guard(). Access, 18+ and breaks are the Arena's own rule (private.fantasy_can_play).
--
-- This repository is public. No story text belongs here: seasons, episodes, scripts, scene lines and picture paths
-- are loaded straight into the private tables below. Members only ever get them through the functions.
--
-- PuntPoints: nothing here gives, takes or stakes any. Both wait for counsel.

insert into public.app_settings (key, value) values
  ('fantasy_story_enabled', 'false'),
  ('fantasy_faceoff_enabled', 'false'),
  ('faceoff_free_entries', '3'),
  ('faceoff_open_limit', '3')
on conflict (key) do nothing;

-- What one use costs Puntr. Voices and pictures are made once and shared, no AI runs while playing, so this is only
-- the download of about 30 MB of sound and video.
insert into public.ai_feature_costs (feature, cost_usd, note) values
  ('arena_episode', 0.00500, 'Download only: voices and scenes are made once and shared'),
  ('arena_faceoff', 0.00000, 'No AI and no paid data')
on conflict (feature) do nothing;
insert into public.credit_prices (feature, title, credits, active) values
  ('arena_episode', 'Fantasy Arena full episode', 5, true),
  ('arena_faceoff', 'Fantasy Arena Face-Off entry', 1, true)
on conflict (feature) do nothing;

/* ---------- Access ---------- */

/** Raised at the top of every pilot function. Admins can test while a switch is off. */
create or replace function private.arena_pilot_guard(p_switch text)
returns uuid language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v uuid := private.fantasy_guard();
begin
  if not private.fantasy_setting(p_switch) and not private.is_admin() then
    raise exception 'arena_pilot_closed' using errcode = 'P0001';
  end if;
  return v;
end;
$$;
revoke all on function private.arena_pilot_guard(text) from public, anon;

/** Whether this member can use a pilot feature now: used for the other side of a Face-Off. */
create or replace function private.arena_pilot_can(p_user uuid, p_switch text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select private.fantasy_can_play(p_user)
     and (private.fantasy_setting(p_switch) or exists (select 1 from public.profiles where id = p_user and role = 'admin'));
$$;
revoke all on function private.arena_pilot_can(uuid, text) from public, anon, authenticated;

/* ---------- Credits: take an entry, and give it back ---------- */

/** Gives back what private.take_credits took for this reference, once. Pro allowance goes back to the allowance. */
create or replace function private.arena_refund(p_user uuid, p_ref text, p_reason text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_spend public.credit_ledger;
begin
  perform pg_advisory_xact_lock(hashtext('credits:' || p_user::text));
  delete from public.pro_usage where user_id = p_user and ref_id = p_ref;
  if found then return true; end if;
  select * into v_spend from public.credit_ledger where user_id = p_user and kind = 'spend' and ref_id = p_ref;
  if not found or exists (select 1 from public.credit_ledger where user_id = p_user and kind = 'refund' and ref_id = p_ref) then
    return false;
  end if;
  insert into public.credit_ledger (user_id, kind, credits, feature, ref_id, reason)
  values (p_user, 'refund', -v_spend.credits, v_spend.feature, p_ref, p_reason);
  return true;
end;
$$;
revoke all on function private.arena_refund(uuid, text, text) from public, anon, authenticated;

/* ---------- Story Mode: tables ---------- */

create table if not exists public.fantasy_story_seasons (
  number smallint primary key check (number > 0),
  title text not null check (char_length(title) between 1 and 80),
  status text not null default 'draft' check (status in ('draft', 'live', 'vault')),
  /* { intro, squad: [{ slug, name, club, stats: {...}, art }], media: { key: path }, next } */
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.fantasy_story_episodes (
  id uuid primary key default gen_random_uuid(),
  season smallint not null references public.fantasy_story_seasons(number) on delete restrict,
  number smallint not null check (number > 0),
  title text not null check (char_length(title) between 1 and 80),
  status text not null default 'draft' check (status in ('draft', 'live')),
  release_at timestamptz,
  version integer,
  created_at timestamptz not null default now(),
  unique (season, number)
);

/* A published version is never edited: a correction is a new version, and a run finishes on the one it started. */
create table if not exists public.fantasy_story_versions (
  id uuid primary key default gen_random_uuid(),
  episode_id uuid not null references public.fantasy_story_episodes(id) on delete restrict,
  version integer not null check (version > 0),
  pack jsonb not null check (jsonb_typeof(pack) = 'object' and pack ? 'scenes' and pack ? 'start'),
  checksum text not null,
  created_at timestamptz not null default now(),
  unique (episode_id, version)
);

create table if not exists public.fantasy_story_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  episode_id uuid not null references public.fantasy_story_episodes(id) on delete restrict,
  version_id uuid not null references public.fantasy_story_versions(id) on delete restrict,
  mode text not null check (mode in ('free', 'full')),
  seed text not null default encode(extensions.gen_random_bytes(8), 'hex'),
  status text not null default 'playing' check (status in ('playing', 'finished', 'left')),
  scene text,
  choices jsonb not null default '{}'::jsonb,
  result jsonb,
  started_at timestamptz not null default now(),
  saved_at timestamptz not null default now(),
  finished_at timestamptz
);
create unique index if not exists fantasy_story_runs_one_open on public.fantasy_story_runs(user_id, episode_id) where status = 'playing';
create index if not exists fantasy_story_runs_user_idx on public.fantasy_story_runs(user_id, started_at desc);
create index if not exists fantasy_story_runs_version_idx on public.fantasy_story_runs(version_id);
create index if not exists fantasy_story_runs_episode_idx on public.fantasy_story_runs(episode_id);

/* What a member has carried out of the season so far. Facts come from the first finished run of each episode. */
create table if not exists public.fantasy_story_saves (
  user_id uuid not null references public.profiles(id) on delete cascade,
  season smallint not null references public.fantasy_story_seasons(number) on delete restrict,
  facts jsonb not null default '{}'::jsonb,
  trust jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, season)
);

/* Stamps, wall tiles, new squad players, and the Arena Points an episode gave (once per episode). */
create table if not exists public.fantasy_story_unlocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('episode', 'stamp', 'tile', 'player')),
  key text not null check (char_length(key) between 1 and 60),
  points integer not null default 0 check (points between 0 and 1000),
  created_at timestamptz not null default now(),
  primary key (user_id, kind, key)
);

/* Steps a member has bought with Arena Points. Five steps a stat: 40, 60, 80, 100, 120. */
create table if not exists public.fantasy_story_stats (
  user_id uuid not null references public.profiles(id) on delete cascade,
  player text not null check (char_length(player) between 1 and 40),
  stat text not null check (stat in ('pace', 'finishing', 'passing', 'nerve')),
  steps smallint not null check (steps between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (user_id, player, stat)
);

create or replace function public.fantasy_story_versions_locked()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'story_version_locked: publish a new version instead' using errcode = 'P0001';
end;
$$;
create or replace trigger fantasy_story_versions_locked before update on public.fantasy_story_versions
  for each row execute function public.fantasy_story_versions_locked();

/* ---------- Face-Off: tables ---------- */

create table if not exists public.fantasy_faceoffs (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'friend' check (kind in ('friend', 'practice')),
  speed text not null default 'slow' check (speed in ('slow', 'live')),
  challenger uuid not null references public.profiles(id) on delete cascade,
  opponent uuid references public.profiles(id) on delete cascade,
  /* Set only for an invite link; whoever opens it first with access can take the place. */
  invite text unique,
  status text not null default 'pending'
    check (status in ('pending', 'active', 'finished', 'declined', 'cancelled', 'expired')),
  rules text not null default 'faceoff-1',
  moment smallint not null default 1 check (moment between 1 and 7),
  deadline timestamptz,
  challenger_goals smallint not null default 0,
  opponent_goals smallint not null default 0,
  challenger_halves smallint not null default 0,
  opponent_halves smallint not null default 0,
  challenger_missed smallint not null default 0,
  opponent_missed smallint not null default 0,
  winner text check (winner in ('challenger', 'opponent', 'draw')),
  forfeit boolean not null default false,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  finished_at timestamptz,
  check (opponent is null or opponent <> challenger),
  check (kind = 'friend' or opponent is null)
);
create index if not exists fantasy_faceoffs_challenger_idx on public.fantasy_faceoffs(challenger, created_at desc);
create index if not exists fantasy_faceoffs_opponent_idx on public.fantasy_faceoffs(opponent, created_at desc);

create table if not exists public.fantasy_faceoff_entries (
  faceoff_id uuid not null references public.fantasy_faceoffs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  free boolean not null,
  credits smallint not null default 0 check (credits >= 0),
  returned_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (faceoff_id, user_id)
);
create index if not exists fantasy_faceoff_entries_user_idx on public.fantasy_faceoff_entries(user_id);

/* side: whose call it is. auto: made by the game after a missed call, or by the practice squad. */
create table if not exists public.fantasy_faceoff_calls (
  faceoff_id uuid not null references public.fantasy_faceoffs(id) on delete cascade,
  moment smallint not null check (moment between 1 and 6),
  side text not null check (side in ('challenger', 'opponent')),
  call text not null check (call in ('middle', 'wide', 'keep', 'deep', 'press', 'show')),
  auto boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (faceoff_id, moment, side)
);

/* Tunnel Talk, pilot: ready-made lines only. Nothing typed is stored. */
create table if not exists public.fantasy_faceoff_lines (
  id bigint generated always as identity primary key,
  faceoff_id uuid not null references public.fantasy_faceoffs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  line text not null check (line in ('eish', 'good_call', 'lucky', 'you_think', 'again', 'well_played',
    'too_easy', 'watch_this', 'nervous', 'sharp', 'my_turn', 'respect')),
  created_at timestamptz not null default now()
);
create index if not exists fantasy_faceoff_lines_match_idx on public.fantasy_faceoff_lines(faceoff_id, id);
create index if not exists fantasy_faceoff_lines_user_idx on public.fantasy_faceoff_lines(user_id);

create table if not exists public.fantasy_faceoff_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  challenges_off boolean not null default false,
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['fantasy_story_seasons', 'fantasy_story_episodes', 'fantasy_story_versions', 'fantasy_story_runs',
    'fantasy_story_saves', 'fantasy_story_unlocks', 'fantasy_story_stats', 'fantasy_faceoffs', 'fantasy_faceoff_entries',
    'fantasy_faceoff_calls', 'fantasy_faceoff_lines', 'fantasy_faceoff_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    -- Members read and write only through the functions: calls stay secret and scripts are released on time.
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

/* ---------- Story Mode: functions ---------- */

/** Arena Points a member can spend: daily rounds plus finished episodes, less what they put into stats.
    Spending never touches fantasy_entries, so it never lowers a place on the table. */
create or replace function private.arena_points(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select greatest(0,
      coalesce((select sum(greatest(e.points, 0)) from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
                 where e.user_id = p_user and r.kind = 'league' and r.status = 'final'), 0)
    + coalesce((select sum(points) from public.fantasy_story_unlocks where user_id = p_user), 0)
    -- n steps cost 40 + 60 + ... = 10n(n + 3)
    - coalesce((select sum(10 * steps * (steps + 3)) from public.fantasy_story_stats where user_id = p_user), 0))::integer;
$$;
revoke all on function private.arena_points(uuid) from public, anon, authenticated;

create or replace function private.story_episode_open(e public.fantasy_story_episodes)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select e.version is not null and ((e.status = 'live' and (e.release_at is null or e.release_at <= now())) or private.is_admin());
$$;
revoke all on function private.story_episode_open(public.fantasy_story_episodes) from public, anon, authenticated;

create or replace function private.story_owns_full(p_user uuid, p_episode uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.fantasy_story_runs where user_id = p_user and episode_id = p_episode and mode = 'full');
$$;
revoke all on function private.story_owns_full(uuid, uuid) from public, anon, authenticated;

create or replace function private.story_squad(p_user uuid, p_season smallint)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(
      case when coalesce((s.p ->> 'locked')::boolean, false)
                and not exists (select 1 from public.fantasy_story_unlocks u where u.user_id = p_user and u.kind = 'player' and u.key = s.p ->> 'slug')
           then (s.p - 'stats') || jsonb_build_object('open', false)
           else (s.p - 'locked') || jsonb_build_object('open', true, 'steps', coalesce(
             (select jsonb_object_agg(t.stat, t.steps) from public.fantasy_story_stats t where t.user_id = p_user and t.player = s.p ->> 'slug'), '{}'::jsonb)) end
      order by s.n), '[]'::jsonb)
    from public.fantasy_story_seasons x, jsonb_array_elements(coalesce(x.content -> 'squad', '[]'::jsonb)) with ordinality s(p, n)
   where x.number = p_season;
$$;
revoke all on function private.story_squad(uuid, smallint) from public, anon, authenticated;

create or replace function public.fantasy_story_home()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := private.arena_pilot_guard('fantasy_story_enabled'); v public.fantasy_story_seasons;
begin
  select * into v from public.fantasy_story_seasons where status = 'live' or (status = 'draft' and private.is_admin())
    order by (status = 'live') desc, number desc limit 1;
  if not found then return jsonb_build_object('season', null); end if;
  return jsonb_build_object(
    'season', jsonb_build_object('number', v.number, 'title', v.title, 'intro', v.content ->> 'intro', 'next', v.content -> 'next',
      'media', coalesce(v.content -> 'media', '{}'::jsonb)),
    'points', private.arena_points(v_uid),
    'credits', public.credit_balance(v_uid),
    'full_price', (select credits from public.credit_prices where feature = 'arena_episode' and active),
    'pro_left', private.pro_credits_left(v_uid),
    'squad', private.story_squad(v_uid, v.number),
    'unlocks', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'key', key) order by created_at) from public.fantasy_story_unlocks where user_id = v_uid), '[]'::jsonb),
    'episodes', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'number', e.number, 'title', e.title,
        'full', private.story_owns_full(v_uid, e.id),
        'finished', exists (select 1 from public.fantasy_story_runs r where r.user_id = v_uid and r.episode_id = e.id and r.status = 'finished'),
        'run', (select r.id from public.fantasy_story_runs r where r.user_id = v_uid and r.episode_id = e.id and r.status = 'playing'),
        -- The comic shows the member's own five and score, so it belongs to their last finished full run.
        'comic', (select r.id from public.fantasy_story_runs r where r.user_id = v_uid and r.episode_id = e.id and r.status = 'finished' and r.mode = 'full'
          order by r.finished_at desc limit 1)) order by e.number)
      from public.fantasy_story_episodes e where e.season = v.number and private.story_episode_open(e)), '[]'::jsonb));
end;
$$;

/** One run with its episode. The free version leaves out every file marked full, so it can't be opened by asking. */
create or replace function private.story_run(p_run public.fantasy_story_runs)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', p_run.id, 'episode_id', p_run.episode_id, 'number', e.number, 'title', e.title, 'mode', p_run.mode,
    'seed', p_run.seed, 'status', p_run.status, 'scene', p_run.scene, 'choices', p_run.choices, 'result', p_run.result,
    'pack', case when p_run.mode = 'full' then v.pack
                 else jsonb_set(v.pack, '{media}', coalesce((select jsonb_object_agg(m.key, m.value) from jsonb_each(v.pack -> 'media') m
                   where not coalesce((m.value ->> 'full')::boolean, false)), '{}'::jsonb)) end,
    'steps', coalesce((select jsonb_object_agg(player, stats) from (select player, jsonb_object_agg(stat, steps) stats
      from public.fantasy_story_stats where user_id = p_run.user_id group by player) x), '{}'::jsonb),
    'save', (select jsonb_build_object('facts', s.facts, 'trust', s.trust) from public.fantasy_story_saves s where s.user_id = p_run.user_id and s.season = e.season))
  from public.fantasy_story_versions v join public.fantasy_story_episodes e on e.id = v.episode_id where v.id = p_run.version_id;
$$;
revoke all on function private.story_run(public.fantasy_story_runs) from public, anon, authenticated;

/** Starts an episode, or carries on with the open run. Full is paid once per episode; replays are free either way. */
create or replace function public.fantasy_story_start(p_episode uuid, p_mode text, p_restart boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := private.arena_pilot_guard('fantasy_story_enabled');
  e public.fantasy_story_episodes; r public.fantasy_story_runs; v_paid jsonb;
begin
  if p_mode is null or p_mode not in ('free', 'full') then raise exception 'story_bad_mode' using errcode = 'P0001'; end if;
  select * into e from public.fantasy_story_episodes where id = p_episode;
  if not found or not private.story_episode_open(e) then raise exception 'story_not_open' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('story:' || v_uid::text));
  if p_mode = 'full' and not private.story_owns_full(v_uid, e.id) then
    v_paid := private.take_credits(v_uid, 'arena_episode', 'arena_episode:' || e.id::text, private.is_admin());
  end if;
  -- Held, so a finish under way in another tab lands first and is never turned back into a run that was left.
  select * into r from public.fantasy_story_runs where user_id = v_uid and episode_id = e.id and status = 'playing' for update;
  if found and p_restart then
    update public.fantasy_story_runs set status = 'left' where id = r.id;
    r := null;
  elsif found and r.mode <> p_mode and p_mode = 'full' then
    -- Moving up to the full version keeps the place and the choices.
    update public.fantasy_story_runs set mode = 'full' where id = r.id returning * into r;
  end if;
  if r.id is null then
    insert into public.fantasy_story_runs (user_id, episode_id, version_id, mode)
    select v_uid, e.id, v.id, p_mode from public.fantasy_story_versions v where v.episode_id = e.id and v.version = e.version
    returning * into r;
  end if;
  return private.story_run(r) || jsonb_build_object('paid', v_paid);
end;
$$;

create or replace function private.story_my_run(p_user uuid, p_run uuid)
returns public.fantasy_story_runs language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.fantasy_story_runs;
begin
  select * into r from public.fantasy_story_runs where id = p_run and user_id = p_user for update;
  if not found then raise exception 'story_not_found' using errcode = 'P0001'; end if;
  return r;
end;
$$;
revoke all on function private.story_my_run(uuid, uuid) from public, anon, authenticated;

create or replace function public.fantasy_story_run(p_run uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return private.story_run(private.story_my_run(private.arena_pilot_guard('fantasy_story_enabled'), p_run));
end;
$$;

/** The options of every choice in a pack: choice id, option id, what it sets. Talk choices, the team sheet and match calls. */
create or replace function private.story_options(p_pack jsonb)
returns table (choice text, option text, effect jsonb) language sql immutable set search_path = public, pg_temp as $$
  select s.value #>> '{choice,id}', o ->> 'id', o
    from jsonb_each(p_pack -> 'scenes') s, jsonb_array_elements(coalesce(s.value #> '{choice,options}', '[]'::jsonb)) o
  union all
  select m ->> 'id', c ->> 'id', c
    from jsonb_each(p_pack -> 'scenes') s, jsonb_array_elements(coalesce(s.value -> 'moments', '[]'::jsonb)) m, jsonb_array_elements(m -> 'calls') c
  union all
  select k.choice, p #>> '{}', jsonb_build_object('set', jsonb_build_object(k.fact, p))
    from jsonb_each(p_pack -> 'scenes') s, jsonb_array_elements(coalesce(s.value -> 'players', '[]'::jsonb)) p,
         (values ('out', 'left_out'), ('captain', 'captain')) k(choice, fact)
   where s.value ->> 'kind' = 'sheet' and not (k.choice = 'out' and p #>> '{}' = s.value ->> 'keeper');
$$;
revoke all on function private.story_options(jsonb) from public, anon, authenticated;

create or replace function private.story_check_choices(p_pack jsonb, p_choices jsonb)
returns void language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_choices is null or jsonb_typeof(p_choices) <> 'object'
     or exists (select 1 from jsonb_each_text(p_choices) c
                 where not exists (select 1 from private.story_options(p_pack) o where o.choice = c.key and o.option = c.value))
     or (p_choices ->> 'out') = (p_choices ->> 'captain') then
    raise exception 'story_bad_choice' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function private.story_check_choices(jsonb, jsonb) from public, anon, authenticated;

/** Saved after every scene and every match moment. */
create or replace function public.fantasy_story_save(p_run uuid, p_scene text, p_choices jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := private.arena_pilot_guard('fantasy_story_enabled');
  r public.fantasy_story_runs := private.story_my_run(v_uid, p_run); v_pack jsonb;
begin
  if r.status <> 'playing' then raise exception 'story_run_over' using errcode = 'P0001'; end if;
  select pack into v_pack from public.fantasy_story_versions where id = r.version_id;
  if p_scene is null or not (v_pack -> 'scenes') ? p_scene then raise exception 'story_bad_choice' using errcode = 'P0001'; end if;
  perform private.story_check_choices(v_pack, p_choices);
  update public.fantasy_story_runs set scene = p_scene, choices = p_choices, saved_at = now() where id = r.id;
end;
$$;

/** Ends a run. What it gives is fixed in the episode and the same win or lose, so the score sent here is only shown back
    to the member. It never reaches an Arena table, a badge or PuntPoints. Each episode gives its rewards once. */
create or replace function public.fantasy_story_finish(p_run uuid, p_choices jsonb, p_us integer, p_them integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := private.arena_pilot_guard('fantasy_story_enabled');
  r public.fantasy_story_runs := private.story_my_run(v_uid, p_run);
  v_pack jsonb; v_season smallint; v_first boolean; v_facts jsonb; v_trust jsonb;
begin
  if r.status = 'finished' then return jsonb_build_object('first', false, 'result', r.result, 'points', private.arena_points(v_uid)); end if;
  if r.status <> 'playing' then raise exception 'story_run_over' using errcode = 'P0001'; end if;
  select v.pack, e.season into v_pack, v_season from public.fantasy_story_versions v join public.fantasy_story_episodes e on e.id = v.episode_id where v.id = r.version_id;
  perform private.story_check_choices(v_pack, p_choices);
  if exists (select 1 from jsonb_array_elements_text(coalesce(v_pack -> 'required', '[]'::jsonb)) q where not p_choices ? q)
     or p_us is null or p_them is null or p_us not between 0 and 9 or p_them not between 0 and 9 then
    raise exception 'story_not_done' using errcode = 'P0001';
  end if;
  update public.fantasy_story_runs set status = 'finished', choices = p_choices, finished_at = now(), saved_at = now(),
    result = jsonb_build_object('us', p_us, 'them', p_them) where id = r.id;

  insert into public.fantasy_story_unlocks (user_id, kind, key, points)
  values (v_uid, 'episode', r.episode_id::text, least(1000, greatest(0, coalesce((v_pack #>> '{award,points}')::integer, 0))))
  on conflict do nothing;
  v_first := found;
  if v_first then
    insert into public.fantasy_story_unlocks (user_id, kind, key)
    select v_uid, k.kind, x from (values ('stamp', 'stamps'), ('tile', 'tiles'), ('player', 'players')) k(kind, list),
      jsonb_array_elements_text(coalesce(v_pack #> array['award', k.list], '[]'::jsonb)) x
    on conflict do nothing;
    -- Facts and trust from an episode's first finished run carry into later ones, where a newer answer replaces an older
    -- one (a new captain, say). Replays never rewrite them.
    select coalesce(jsonb_object_agg(f.key, f.value), '{}'::jsonb) into v_facts
      from jsonb_each_text(p_choices) c join private.story_options(v_pack) o on o.choice = c.key and o.option = c.value,
           jsonb_each(coalesce(o.effect -> 'set', '{}'::jsonb)) f;
    select coalesce(jsonb_object_agg(player, greatest(0, least(4, total))), '{}'::jsonb) into v_trust from (
      select player, sum(n) total from (
        select t.key player, t.value::integer n from jsonb_each_text(p_choices) c
          join private.story_options(v_pack) o on o.choice = c.key and o.option = c.value,
          jsonb_each_text(coalesce(o.effect -> 'trust', '{}'::jsonb)) t
        union all
        select b.key, coalesce((s.trust ->> b.key)::integer, b.value::integer)
          from jsonb_each_text(coalesce(v_pack -> 'trust', '{}'::jsonb)) b
          left join public.fantasy_story_saves s on s.user_id = v_uid and s.season = v_season) y group by player) z;
    insert into public.fantasy_story_saves as s (user_id, season, facts, trust) values (v_uid, v_season, v_facts, v_trust)
    on conflict (user_id, season) do update set facts = s.facts || v_facts, trust = s.trust || v_trust, updated_at = now();
  end if;
  return jsonb_build_object('first', v_first, 'award', v_pack -> 'award', 'points', private.arena_points(v_uid),
    'result', jsonb_build_object('us', p_us, 'them', p_them));
end;
$$;

/** The private files this member may open now. The app's server signs short-lived links for exactly these. */
create or replace function public.fantasy_story_files(p_run uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := private.arena_pilot_guard('fantasy_story_enabled'); r public.fantasy_story_runs;
begin
  if p_run is null then
    return coalesce((public.fantasy_story_home() #> '{season,media}'), '{}'::jsonb);
  end if;
  select * into r from public.fantasy_story_runs where id = p_run and user_id = v_uid;
  if not found then raise exception 'story_not_found' using errcode = 'P0001'; end if;
  return coalesce((select jsonb_object_agg(m.key, m.value ->> 'path') from jsonb_each(private.story_run(r) #> '{pack,media}') m), '{}'::jsonb);
end;
$$;

create or replace function public.fantasy_story_raise(p_player text, p_stat text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := private.arena_pilot_guard('fantasy_story_enabled'); v_steps integer; v_cost integer;
begin
  if p_stat is null or p_stat not in ('pace', 'finishing', 'passing', 'nerve') then raise exception 'story_bad_choice' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.fantasy_story_seasons s, jsonb_array_elements(private.story_squad(v_uid, s.number)) p
                  where s.status <> 'draft' or private.is_admin()
                  group by () having bool_or(p ->> 'slug' = p_player and (p ->> 'open')::boolean)) then
    raise exception 'story_player_locked' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('story:' || v_uid::text));
  v_steps := coalesce((select steps from public.fantasy_story_stats where user_id = v_uid and player = p_player and stat = p_stat), 0);
  if v_steps >= 5 then raise exception 'story_stat_full' using errcode = 'P0001'; end if;
  v_cost := 40 + 20 * v_steps;
  if private.arena_points(v_uid) < v_cost then raise exception 'story_not_enough_points' using errcode = 'P0001'; end if;
  insert into public.fantasy_story_stats (user_id, player, stat, steps) values (v_uid, p_player, p_stat, 1)
  on conflict (user_id, player, stat) do update set steps = public.fantasy_story_stats.steps + 1, updated_at = now();
  return jsonb_build_object('steps', v_steps + 1, 'points', private.arena_points(v_uid));
end;
$$;

/** Loads an episode version (service role only: scripts never pass through this repository). */
create or replace function public.fantasy_story_publish(p_season integer, p_number integer, p_title text, p_pack jsonb)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare e public.fantasy_story_episodes; v integer;
begin
  insert into public.fantasy_story_episodes (season, number, title) values (p_season, p_number, p_title)
  on conflict (season, number) do update set title = excluded.title returning * into e;
  if not (p_pack -> 'scenes') ? (p_pack ->> 'start') then raise exception 'story_bad_pack' using errcode = 'P0001'; end if;
  select coalesce(max(version), 0) + 1 into v from public.fantasy_story_versions where episode_id = e.id;
  insert into public.fantasy_story_versions (episode_id, version, pack, checksum) values (e.id, v, p_pack, md5(p_pack::text));
  update public.fantasy_story_episodes set version = v where id = e.id;
  return v;
end;
$$;

/* ---------- Face-Off: functions ---------- */

/** What one moment gives: 'goal', 'half' or 'stopped'. Each attack beats one defence, half beats one, loses to one. */
create or replace function private.faceoff_outcome(p_attack text, p_defence text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select case p_attack || '>' || p_defence
    when 'middle>press' then 'goal' when 'wide>deep' then 'goal' when 'keep>show' then 'goal'
    when 'middle>show' then 'half' when 'wide>press' then 'half' when 'keep>deep' then 'half'
    else 'stopped' end;
$$;
revoke all on function private.faceoff_outcome(text, text) from public, anon, authenticated;

/** The challenger attacks in moments 1, 3 and 5. */
create or replace function private.faceoff_attacks(p_moment integer, p_side text)
returns boolean language sql immutable set search_path = public, pg_temp as $$
  select (p_moment % 2 = 1) = (p_side = 'challenger');
$$;
revoke all on function private.faceoff_attacks(integer, text) from public, anon, authenticated;

create or replace function private.faceoff_random_call(p_moment integer, p_side text)
returns text language sql volatile set search_path = public, pg_temp as $$
  select (case when private.faceoff_attacks(p_moment, p_side) then array['middle', 'wide', 'keep'] else array['deep', 'press', 'show'] end)[1 + floor(random() * 3)::integer];
$$;
revoke all on function private.faceoff_random_call(integer, text) from public, anon, authenticated;

create or replace function private.faceoff_note(p_user uuid, p_title text, p_message text, p_id uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into public.notifications (title, message, category, target_url, audience, recipient_id, published_at)
  select left(p_title, 140), left(p_message, 400), 'fantasy', '/fantasy-arena/play/face-off/' || p_id::text, 'all', p_user, now()
   where p_user is not null;
$$;
revoke all on function private.faceoff_note(uuid, text, text, uuid) from public, anon, authenticated;

/** The first three entries are free. One that came back (nobody accepted, or it was called off) is not used up. */
create or replace function private.faceoff_free_left(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select greatest(0, public.setting_int('faceoff_free_entries', 3) - (select count(*) from public.fantasy_faceoff_entries
    where user_id = p_user and free and returned_at is null))::integer;
$$;
revoke all on function private.faceoff_free_left(uuid) from public, anon, authenticated;

create or replace function private.faceoff_enter(p_id uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_free boolean; v_paid jsonb;
begin
  -- One entry at a time per member, so two taps can't both use the last free one.
  perform pg_advisory_xact_lock(hashtext('credits:' || p_user::text));
  v_free := private.faceoff_free_left(p_user) > 0;
  if not v_free then
    v_paid := private.take_credits(p_user, 'arena_faceoff', 'arena_faceoff:' || p_id::text,
      exists (select 1 from public.profiles where id = p_user and role = 'admin'));
  end if;
  insert into public.fantasy_faceoff_entries (faceoff_id, user_id, free, credits)
  values (p_id, p_user, v_free, coalesce((v_paid ->> 'charged')::integer, 0));
end;
$$;
revoke all on function private.faceoff_enter(uuid, uuid) from public, anon, authenticated;

/** Closes a match nobody finished and gives every entry back. */
create or replace function private.faceoff_close(p_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare e record;
begin
  update public.fantasy_faceoffs set status = p_status, finished_at = now(), deadline = null
   where id = p_id and status in ('pending', 'active');
  if not found then return; end if;
  for e in update public.fantasy_faceoff_entries set returned_at = now() where faceoff_id = p_id and returned_at is null returning * loop
    if not e.free then perform private.arena_refund(e.user_id, 'arena_faceoff:' || p_id::text, p_reason); end if;
  end loop;
end;
$$;
revoke all on function private.faceoff_close(uuid, text, text) from public, anon, authenticated;

create or replace function private.faceoff_finish(f public.fantasy_faceoffs, p_winner text, p_forfeit boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.fantasy_faceoffs set status = 'finished', winner = p_winner, forfeit = p_forfeit, finished_at = now(), deadline = null where id = f.id;
  if f.kind = 'friend' then
    perform private.faceoff_note(u, 'Your Face-Off is over', 'See how it ended in the tunnel.', f.id) from unnest(array[f.challenger, f.opponent]) u;
  end if;
end;
$$;
revoke all on function private.faceoff_finish(public.fantasy_faceoffs, text, boolean) from public, anon, authenticated;

/** Moves a match on: shows a moment once both calls are in, plays a missed call after the time is up, ends it after six.
    Runs whenever either player opens or plays the match, so there is no scheduled job. Safe to run again. */
create or replace function private.faceoff_advance(p_id uuid)
returns public.fantasy_faceoffs language plpgsql security definer set search_path = public, pg_temp as $$
declare
  f public.fantasy_faceoffs; s text; v_a text; v_d text; v_out text; v_step interval; v_next timestamptz; v_att text;
begin
  select * into f from public.fantasy_faceoffs where id = p_id for update;
  if f.status = 'pending' and f.created_at + interval '24 hours' <= now() then
    perform private.faceoff_close(p_id, 'expired', 'Face-Off not accepted in 24 hours');
    select * into f from public.fantasy_faceoffs where id = p_id;
    return f;
  end if;
  v_step := case f.speed when 'live' then interval '30 seconds' else interval '24 hours' end;

  while f.status = 'active' loop
    if (select count(*) from public.fantasy_faceoff_calls where faceoff_id = p_id and moment = f.moment) < 2 then
      exit when f.deadline is null or f.deadline > now();
      if f.moment = 1 and not exists (select 1 from public.fantasy_faceoff_calls where faceoff_id = p_id) then
        -- Nobody made a call: the match never started.
        perform private.faceoff_close(p_id, 'cancelled', 'Face-Off never started');
        exit;
      end if;
      foreach s in array array['challenger', 'opponent'] loop
        if not exists (select 1 from public.fantasy_faceoff_calls where faceoff_id = p_id and moment = f.moment and side = s) then
          if s = 'challenger' then f.challenger_missed := f.challenger_missed + 1; else f.opponent_missed := f.opponent_missed + 1; end if;
        end if;
      end loop;
      update public.fantasy_faceoffs set challenger_missed = f.challenger_missed, opponent_missed = f.opponent_missed where id = p_id;
      -- One missed call is a warning and the game calls for them. A second one ends the match.
      if f.challenger_missed >= 2 or f.opponent_missed >= 2 then
        perform private.faceoff_finish(f, case when f.challenger_missed >= 2 and f.opponent_missed >= 2 then 'draw'
          when f.challenger_missed >= 2 then 'opponent' else 'challenger' end, true);
        exit;
      end if;
      insert into public.fantasy_faceoff_calls (faceoff_id, moment, side, call, auto)
      select p_id, f.moment, x, private.faceoff_random_call(f.moment, x), true from unnest(array['challenger', 'opponent']) x
      on conflict do nothing;
      v_next := f.deadline + v_step;
    else
      v_next := now() + v_step;
    end if;

    v_att := case when private.faceoff_attacks(f.moment, 'challenger') then 'challenger' else 'opponent' end;
    select max(call) filter (where side = v_att), max(call) filter (where side <> v_att) into v_a, v_d
      from public.fantasy_faceoff_calls where faceoff_id = p_id and moment = f.moment;
    v_out := private.faceoff_outcome(v_a, v_d);
    update public.fantasy_faceoffs set
      challenger_goals = challenger_goals + (v_out = 'goal' and v_att = 'challenger')::integer,
      opponent_goals = opponent_goals + (v_out = 'goal' and v_att = 'opponent')::integer,
      challenger_halves = challenger_halves + (v_out = 'half' and v_att = 'challenger')::integer,
      opponent_halves = opponent_halves + (v_out = 'half' and v_att = 'opponent')::integer,
      moment = moment + 1, deadline = case when kind = 'practice' then null else v_next end
     where id = p_id returning * into f;
    if f.moment > 6 then
      -- Goals first, then half chances. Level on both is a draw.
      perform private.faceoff_finish(f, case
        when (f.challenger_goals, f.challenger_halves) > (f.opponent_goals, f.opponent_halves) then 'challenger'
        when (f.challenger_goals, f.challenger_halves) < (f.opponent_goals, f.opponent_halves) then 'opponent' else 'draw' end, false);
    end if;
    select * into f from public.fantasy_faceoffs where id = p_id;
  end loop;
  select * into f from public.fantasy_faceoffs where id = p_id;
  return f;
end;
$$;
revoke all on function private.faceoff_advance(uuid) from public, anon, authenticated;

create or replace function private.faceoff_blocked(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.dm_blocks where (blocker_id, blocked_id) in ((p_a, p_b), (p_b, p_a)));
$$;
revoke all on function private.faceoff_blocked(uuid, uuid) from public, anon, authenticated;

/** Name and wins between two members, for the versus line. */
create or replace function private.faceoff_rivalry(p_me uuid, p_them uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'won', count(*) filter (where winner = case when challenger = p_me then 'challenger' else 'opponent' end),
    'lost', count(*) filter (where winner = case when challenger = p_me then 'opponent' else 'challenger' end),
    'drawn', count(*) filter (where winner = 'draw'))
  from public.fantasy_faceoffs where status = 'finished' and kind = 'friend'
   and ((challenger = p_me and opponent = p_them) or (challenger = p_them and opponent = p_me));
$$;
revoke all on function private.faceoff_rivalry(uuid, uuid) from public, anon, authenticated;

create or replace function private.faceoff_player(p_user uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('username', username::text, 'avatar_url', avatar_url) from public.profiles where id = p_user;
$$;
revoke all on function private.faceoff_player(uuid) from public, anon, authenticated;

/** One match as this member sees it. The other side's call is only 'in' or not until both are made. */
create or replace function private.faceoff_view(f public.fantasy_faceoffs, p_me uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with x as (select case when f.challenger = p_me then 'challenger' else 'opponent' end me,
                    case when f.challenger = p_me then 'opponent' else 'challenger' end them,
                    case when f.challenger = p_me then f.opponent else f.challenger end other)
  select jsonb_build_object('id', f.id, 'kind', f.kind, 'speed', f.speed, 'status', f.status, 'now', now(),
    'mine', f.challenger = p_me,
    'them', case when f.kind = 'friend' then private.faceoff_player(x.other) end,
    'invite', case when f.challenger = p_me and f.status = 'pending' then f.invite end,
    'expires_at', case when f.status = 'pending' then f.created_at + interval '24 hours' end,
    'moment', least(f.moment, 6), 'attacking', private.faceoff_attacks(least(f.moment, 6), x.me), 'deadline', f.deadline,
    'my_call', (select call from public.fantasy_faceoff_calls where faceoff_id = f.id and moment = f.moment and side = x.me),
    'their_call_in', exists (select 1 from public.fantasy_faceoff_calls where faceoff_id = f.id and moment = f.moment and side = x.them),
    'my_goals', case when x.me = 'challenger' then f.challenger_goals else f.opponent_goals end,
    'their_goals', case when x.me = 'challenger' then f.opponent_goals else f.challenger_goals end,
    'my_missed', case when x.me = 'challenger' then f.challenger_missed else f.opponent_missed end,
    'result', case when f.status <> 'finished' then null when f.winner = 'draw' then 'draw' when f.winner = x.me then 'win' else 'defeat' end,
    'forfeit', f.forfeit, 'finished_at', f.finished_at,
    'entry', (select jsonb_build_object('free', free, 'credits', credits, 'returned', returned_at is not null) from public.fantasy_faceoff_entries where faceoff_id = f.id and user_id = p_me),
    'rivalry', case when f.kind = 'friend' and x.other is not null then private.faceoff_rivalry(p_me, x.other) end,
    'moments', coalesce((select jsonb_agg(jsonb_build_object('moment', m.moment, 'attacking', private.faceoff_attacks(m.moment, x.me),
        'mine', m.mine, 'theirs', m.theirs, 'my_auto', m.my_auto,
        'outcome', case when private.faceoff_attacks(m.moment, x.me) then private.faceoff_outcome(m.mine, m.theirs) else private.faceoff_outcome(m.theirs, m.mine) end) order by m.moment)
      from (select moment, max(call) filter (where side = x.me) mine, max(call) filter (where side = x.them) theirs, bool_or(auto) filter (where side = x.me) my_auto
              from public.fantasy_faceoff_calls where faceoff_id = f.id and moment < f.moment group by moment) m), '[]'::jsonb),
    'lines', case when f.kind = 'practice' or private.faceoff_blocked(f.challenger, f.opponent) then '[]'::jsonb else
      coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'mine', l.user_id = p_me, 'line', l.line) order by l.id)
        from (select * from public.fantasy_faceoff_lines where faceoff_id = f.id order by id desc limit 30) l), '[]'::jsonb) end,
    'can_talk', f.kind = 'friend' and f.opponent is not null and f.status in ('active', 'finished')
      and (f.finished_at is null or f.finished_at > now() - interval '24 hours') and not private.faceoff_blocked(f.challenger, f.opponent))
  from x;
$$;
revoke all on function private.faceoff_view(public.fantasy_faceoffs, uuid) from public, anon, authenticated;

create or replace function public.fantasy_faceoff_home()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := private.arena_pilot_guard('fantasy_faceoff_enabled'); v uuid;
begin
  for v in select id from public.fantasy_faceoffs where v_uid in (challenger, opponent)
             and ((status = 'pending' and created_at <= now() - interval '24 hours') or (status = 'active' and deadline <= now())) loop
    perform private.faceoff_advance(v);
  end loop;
  return jsonb_build_object(
    'free_left', private.faceoff_free_left(v_uid),
    'price', (select credits from public.credit_prices where feature = 'arena_faceoff' and active),
    'credits', public.credit_balance(v_uid), 'pro_left', private.pro_credits_left(v_uid),
    'challenges_off', coalesce((select challenges_off from public.fantasy_faceoff_settings where user_id = v_uid), false),
    'matches', coalesce((select jsonb_agg(private.faceoff_view(f, v_uid) - 'moments' - 'lines' order by f.created_at desc) from public.fantasy_faceoffs f
      where v_uid in (f.challenger, f.opponent) and f.kind = 'friend' and (f.status in ('pending', 'active') or f.finished_at > now() - interval '3 days')), '[]'::jsonb),
    -- Members of the same Mini-League who can play and take challenges.
    'mates', coalesce((select jsonb_agg(m.p order by m.name) from (
        select distinct on (p.id) p.username::text as name,
          private.faceoff_player(p.id) || jsonb_build_object('rivalry', private.faceoff_rivalry(v_uid, p.id)) as p
          from public.league_members a join public.league_members b on b.league_id = a.league_id and b.left_at is null and b.user_id <> v_uid
          join public.profiles p on p.id = b.user_id
         where a.user_id = v_uid and a.left_at is null and private.arena_pilot_can(p.id, 'fantasy_faceoff_enabled')
           and not private.faceoff_blocked(v_uid, p.id)
           and not exists (select 1 from public.fantasy_faceoff_settings s where s.user_id = p.id and s.challenges_off)
         order by p.id limit 50) m), '[]'::jsonb));
end;
$$;

/** Challenge a member by username, make an invite link (no username), or practise against the game for nothing. */
create or replace function public.fantasy_faceoff_create(p_opponent text default null, p_speed text default 'slow', p_practice boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := private.arena_pilot_guard('fantasy_faceoff_enabled'); v_opp uuid; f public.fantasy_faceoffs;
begin
  if p_speed is null or p_speed not in ('slow', 'live') then raise exception 'faceoff_bad_call' using errcode = 'P0001'; end if;
  if coalesce(p_practice, false) then
    update public.fantasy_faceoffs set status = 'cancelled', finished_at = now() where challenger = v_uid and kind = 'practice' and status = 'active';
    insert into public.fantasy_faceoffs (kind, speed, challenger, status, accepted_at) values ('practice', 'slow', v_uid, 'active', now()) returning * into f;
    return private.faceoff_view(f, v_uid);
  end if;
  perform pg_advisory_xact_lock(hashtext('faceoff:' || v_uid::text));
  if (select count(*) from public.fantasy_faceoffs where challenger = v_uid and status = 'pending' and created_at > now() - interval '24 hours')
     >= public.setting_int('faceoff_open_limit', 3) then
    raise exception 'faceoff_open_limit' using errcode = 'P0001';
  end if;
  if nullif(btrim(p_opponent), '') is not null then
    select id into v_opp from public.profiles where username = lower(ltrim(btrim(p_opponent), '@'));
    if v_opp = v_uid then raise exception 'faceoff_self' using errcode = 'P0001'; end if;
    -- One answer for every reason, so nobody learns that a member is on a break, blocked them or has no access.
    if v_opp is null or not private.arena_pilot_can(v_opp, 'fantasy_faceoff_enabled') or private.faceoff_blocked(v_uid, v_opp)
       or exists (select 1 from public.fantasy_faceoff_settings where user_id = v_opp and challenges_off) then
      raise exception 'faceoff_unavailable' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.fantasy_faceoffs where status in ('pending', 'active') and created_at > now() - interval '8 days'
                and ((challenger = v_uid and opponent = v_opp) or (challenger = v_opp and opponent = v_uid))) then
      raise exception 'faceoff_already_open' using errcode = 'P0001';
    end if;
  end if;
  insert into public.fantasy_faceoffs (speed, challenger, opponent, invite)
  values (p_speed, v_uid, v_opp, case when v_opp is null then encode(extensions.gen_random_bytes(9), 'hex') end) returning * into f;
  perform private.faceoff_enter(f.id, v_uid);
  perform private.faceoff_note(v_opp, 'You have a Face-Off challenge',
    '@' || (select username from public.profiles where id = v_uid) || ' wants a Face-Off. Answer within 24 hours.', f.id);
  return private.faceoff_view(f, v_uid);
end;
$$;

/** What an invite shows before it is accepted. */
create or replace function public.fantasy_faceoff_invite(p_invite text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := private.arena_pilot_guard('fantasy_faceoff_enabled'); f public.fantasy_faceoffs;
begin
  select * into f from public.fantasy_faceoffs where invite = p_invite;
  if not found then raise exception 'faceoff_gone' using errcode = 'P0001'; end if;
  f := private.faceoff_advance(f.id);
  if v_uid in (f.challenger, coalesce(f.opponent, f.challenger)) then return jsonb_build_object('id', f.id, 'mine', f.challenger = v_uid, 'open', false); end if;
  if f.status <> 'pending' or private.faceoff_blocked(v_uid, f.challenger) then raise exception 'faceoff_gone' using errcode = 'P0001'; end if;
  return jsonb_build_object('id', f.id, 'mine', false, 'open', true, 'from', private.faceoff_player(f.challenger), 'speed', f.speed,
    'free_left', private.faceoff_free_left(v_uid), 'price', (select credits from public.credit_prices where feature = 'arena_faceoff' and active));
end;
$$;

/** p_answer: 'accept', 'decline' (the invited member) or 'cancel' (the challenger). Declining and cancelling return the entry. */
create or replace function public.fantasy_faceoff_answer(p_id uuid, p_answer text, p_invite text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := private.arena_pilot_guard('fantasy_faceoff_enabled'); f public.fantasy_faceoffs;
begin
  select * into f from public.fantasy_faceoffs where id = p_id and kind = 'friend'
    and (v_uid in (challenger, opponent) or (opponent is null and invite = p_invite));
  if not found then raise exception 'faceoff_gone' using errcode = 'P0001'; end if;
  f := private.faceoff_advance(p_id);  -- locks the row, so two people can't take one invite
  if f.status <> 'pending' or (f.opponent is not null and v_uid not in (f.challenger, f.opponent)) then raise exception 'faceoff_gone' using errcode = 'P0001'; end if;
  if p_answer = 'cancel' and v_uid = f.challenger then
    perform private.faceoff_close(p_id, 'cancelled', 'Face-Off cancelled before it was accepted');
  elsif p_answer = 'decline' and v_uid = f.opponent then
    perform private.faceoff_close(p_id, 'declined', 'Face-Off declined');
    perform private.faceoff_note(f.challenger, 'Your Face-Off was not accepted', 'Your entry is back.', p_id);
  elsif p_answer = 'accept' and v_uid <> f.challenger then
    -- A break that starts right now can't slip past: it also ends the member's Face-Offs (fantasy_pilot_on_profile), and
    -- both that and this need the same row.
    if not private.arena_pilot_can(f.challenger, 'fantasy_faceoff_enabled') or private.faceoff_blocked(v_uid, f.challenger) then
      raise exception 'faceoff_gone' using errcode = 'P0001';
    end if;
    perform private.faceoff_enter(p_id, v_uid);
    update public.fantasy_faceoffs set opponent = v_uid, invite = null, status = 'active', accepted_at = now(),
      deadline = now() + case speed when 'live' then interval '60 seconds' else interval '24 hours' end where id = p_id;
    perform private.faceoff_note(f.challenger, 'Your Face-Off is on', 'Make your first call.', p_id);
  else
    raise exception 'faceoff_bad_call' using errcode = 'P0001';
  end if;
  select * into f from public.fantasy_faceoffs where id = p_id;
  return private.faceoff_view(f, v_uid);
end;
$$;

create or replace function private.faceoff_mine(p_user uuid, p_id uuid)
returns public.fantasy_faceoffs language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.fantasy_faceoffs where id = p_id and p_user in (challenger, opponent)) then
    raise exception 'faceoff_gone' using errcode = 'P0001';
  end if;
  return private.faceoff_advance(p_id);
end;
$$;
revoke all on function private.faceoff_mine(uuid, uuid) from public, anon, authenticated;

create or replace function public.fantasy_faceoff(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := private.arena_pilot_guard('fantasy_faceoff_enabled'); f public.fantasy_faceoffs;
begin
  -- Two steps on purpose: the view is a stable function, so in one step it would not see what the first one changed.
  f := private.faceoff_mine(v_uid, p_id);
  return private.faceoff_view(f, v_uid);
end;
$$;

/** Locks in one secret call. It can't be changed, and a call for a moment that has passed is refused. */
create or replace function public.fantasy_faceoff_call(p_id uuid, p_moment integer, p_call text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := private.arena_pilot_guard('fantasy_faceoff_enabled'); f public.fantasy_faceoffs := private.faceoff_mine(v_uid, p_id); v_side text;
begin
  v_side := case when f.challenger = v_uid then 'challenger' else 'opponent' end;
  if f.status <> 'active' or p_moment is distinct from f.moment::integer then raise exception 'faceoff_too_late' using errcode = 'P0001'; end if;
  if p_call is null or p_call <> all (case when private.faceoff_attacks(f.moment, v_side) then array['middle', 'wide', 'keep'] else array['deep', 'press', 'show'] end) then
    raise exception 'faceoff_bad_call' using errcode = 'P0001';
  end if;
  insert into public.fantasy_faceoff_calls (faceoff_id, moment, side, call) values (p_id, f.moment, v_side, p_call) on conflict do nothing;
  if not found then raise exception 'faceoff_too_late' using errcode = 'P0001'; end if;
  if f.kind = 'practice' then
    insert into public.fantasy_faceoff_calls (faceoff_id, moment, side, call, auto) values (p_id, f.moment, 'opponent', private.faceoff_random_call(f.moment, 'opponent'), true);
  elsif f.speed = 'slow' and not exists (select 1 from public.fantasy_faceoff_calls where faceoff_id = p_id and moment = f.moment and side <> v_side) then
    perform private.faceoff_note(case when v_side = 'challenger' then f.opponent else f.challenger end, 'Your call in Face-Off',
      'Moment ' || f.moment || ' of 6 is waiting for you.', p_id);
  end if;
  f := private.faceoff_advance(p_id);
  return private.faceoff_view(f, v_uid);
end;
$$;

create or replace function public.fantasy_faceoff_say(p_id uuid, p_line text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := private.arena_pilot_guard('fantasy_faceoff_enabled'); f public.fantasy_faceoffs := private.faceoff_mine(v_uid, p_id); v jsonb;
begin
  v := private.faceoff_view(f, v_uid);
  if not (v ->> 'can_talk')::boolean then raise exception 'faceoff_talk_closed' using errcode = 'P0001'; end if;
  if (select count(*) from public.fantasy_faceoff_lines where faceoff_id = p_id and user_id = v_uid and created_at > now() - interval '1 minute') >= 6
     or (select count(*) from public.fantasy_faceoff_lines where faceoff_id = p_id and user_id = v_uid) >= 40 then
    raise exception 'faceoff_talk_slow' using errcode = 'P0001';
  end if;
  insert into public.fantasy_faceoff_lines (faceoff_id, user_id, line) values (p_id, v_uid, p_line);
  return private.faceoff_view(f, v_uid);
exception when check_violation then raise exception 'faceoff_bad_call' using errcode = 'P0001';
end;
$$;

create or replace function public.fantasy_faceoff_set_challenges(p_off boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := private.arena_pilot_guard('fantasy_faceoff_enabled');
begin
  insert into public.fantasy_faceoff_settings (user_id, challenges_off) values (v_uid, coalesce(p_off, false))
  on conflict (user_id) do update set challenges_off = excluded.challenges_off, updated_at = now();
end;
$$;

/* ---------- Breaks, bans, account deletion, data export ---------- */

/** A member who starts a break, is banned or deletes the account leaves every open match, and both entries go back. */
create or replace function public.fantasy_pilot_on_profile()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v uuid;
begin
  if (new.responsible_play_locked and not old.responsible_play_locked) or (new.is_banned and not old.is_banned)
     or (new.username::text like 'deleted-%' and old.username::text not like 'deleted-%') then
    for v in select id from public.fantasy_faceoffs where new.id in (challenger, opponent) and status in ('pending', 'active') loop
      perform private.faceoff_close(v, 'cancelled', 'Face-Off called off');
    end loop;
  end if;
  if new.username::text like 'deleted-%' and old.username::text not like 'deleted-%' then
    delete from public.fantasy_story_runs where user_id = new.id;
    delete from public.fantasy_story_saves where user_id = new.id;
    delete from public.fantasy_story_unlocks where user_id = new.id;
    delete from public.fantasy_story_stats where user_id = new.id;
    delete from public.fantasy_faceoff_lines where user_id = new.id;
    delete from public.fantasy_faceoff_settings where user_id = new.id;
  end if;
  return new;
end;
$$;
create or replace trigger fantasy_pilot_on_profile after update of responsible_play_locked, is_banned, username on public.profiles
  for each row execute function public.fantasy_pilot_on_profile();

create or replace function private.arena_pilot_export()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('fantasy_arena_story', jsonb_build_object(
      'episodes_played', coalesce((select jsonb_agg(jsonb_build_object('season', e.season, 'episode', e.number, 'version', r.mode, 'status', r.status,
          'choices', r.choices, 'score', r.result, 'started_at', r.started_at, 'finished_at', r.finished_at) order by r.started_at)
        from public.fantasy_story_runs r join public.fantasy_story_episodes e on e.id = r.episode_id where r.user_id = auth.uid()), '[]'::jsonb),
      'saved', coalesce((select jsonb_agg(jsonb_build_object('season', season, 'facts', facts, 'trust', trust)) from public.fantasy_story_saves where user_id = auth.uid()), '[]'::jsonb),
      'unlocked', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'key', key, 'points', points, 'at', created_at) order by created_at) from public.fantasy_story_unlocks where user_id = auth.uid()), '[]'::jsonb),
      'player_stats', coalesce((select jsonb_agg(jsonb_build_object('player', player, 'stat', stat, 'steps', steps)) from public.fantasy_story_stats where user_id = auth.uid()), '[]'::jsonb)),
    'fantasy_arena_face_off', jsonb_build_object(
      'challenges_off', (select challenges_off from public.fantasy_faceoff_settings where user_id = auth.uid()),
      'matches', coalesce((select jsonb_agg(jsonb_build_object('kind', f.kind, 'speed', f.speed, 'status', f.status, 'created_at', f.created_at, 'finished_at', f.finished_at,
          'my_goals', case when f.challenger = auth.uid() then f.challenger_goals else f.opponent_goals end,
          'their_goals', case when f.challenger = auth.uid() then f.opponent_goals else f.challenger_goals end,
          'my_calls', (select jsonb_agg(c.call order by c.moment) from public.fantasy_faceoff_calls c where c.faceoff_id = f.id and c.side = case when f.challenger = auth.uid() then 'challenger' else 'opponent' end),
          'my_lines', (select jsonb_agg(l.line order by l.id) from public.fantasy_faceoff_lines l where l.faceoff_id = f.id and l.user_id = auth.uid())) order by f.created_at)
        from public.fantasy_faceoffs f where auth.uid() in (f.challenger, f.opponent)), '[]'::jsonb)));
$$;
revoke all on function private.arena_pilot_export() from public, anon;
grant execute on function private.arena_pilot_export() to authenticated;

create or replace function public.export_my_data()
returns jsonb language sql stable set search_path = public, private, pg_temp as $$
  select private.export_my_data() || private.fantasy_export() || private.punt_ai_export() || private.arena_pilot_export();
$$;

/* ---------- Access for the page, switches for Admin ---------- */

create or replace function public.fantasy_pilot_access()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'story', auth.uid() is not null and private.mfa_ok() and private.arena_pilot_can(auth.uid(), 'fantasy_story_enabled'),
    'faceoff', auth.uid() is not null and private.mfa_ok() and private.arena_pilot_can(auth.uid(), 'fantasy_faceoff_enabled'));
$$;

create or replace function public.fantasy_admin_pilot()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  -- Admins are left out of the numbers.
  return jsonb_build_object(
    'story', private.fantasy_setting('fantasy_story_enabled'), 'faceoff', private.fantasy_setting('fantasy_faceoff_enabled'),
    'started', (select count(distinct r.user_id) from public.fantasy_story_runs r join public.profiles p on p.id = r.user_id where p.role <> 'admin'),
    'finished', (select count(distinct r.user_id) from public.fantasy_story_runs r join public.profiles p on p.id = r.user_id where p.role <> 'admin' and r.status = 'finished'),
    'full', (select count(distinct r.user_id) from public.fantasy_story_runs r join public.profiles p on p.id = r.user_id where p.role <> 'admin' and r.mode = 'full'),
    'faceoffs', (select count(*) from public.fantasy_faceoffs where kind = 'friend'),
    'faceoffs_finished', (select count(*) from public.fantasy_faceoffs where kind = 'friend' and status = 'finished'),
    'came_back', (select count(*) from (select r.user_id from public.fantasy_story_runs r join public.profiles p on p.id = r.user_id where p.role <> 'admin'
      group by r.user_id having bool_or(r.started_at > (select min(finished_at) from public.fantasy_story_runs x where x.user_id = r.user_id)
        and r.started_at <= (select min(finished_at) from public.fantasy_story_runs x where x.user_id = r.user_id) + interval '7 days')) y));
end;
$$;

create or replace function public.fantasy_admin_set_pilot(p_feature text, p_on boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.is_admin() or not private.mfa_ok() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_feature is null or p_feature not in ('story', 'faceoff') or p_on is null then raise exception 'bad_switch' using errcode = 'P0001'; end if;
  update public.app_settings set value = p_on::text, updated_at = now(), updated_by = auth.uid() where key = 'fantasy_' || p_feature || '_enabled';
  perform private.log_admin_action('fantasy_pilot_switch', null, p_feature, jsonb_build_object('on', p_on));
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['fantasy_story_home()', 'fantasy_story_start(uuid, text, boolean)', 'fantasy_story_run(uuid)', 'fantasy_story_save(uuid, text, jsonb)',
    'fantasy_story_finish(uuid, jsonb, integer, integer)', 'fantasy_story_files(uuid)', 'fantasy_story_raise(text, text)', 'fantasy_faceoff_home()',
    'fantasy_faceoff_create(text, text, boolean)', 'fantasy_faceoff_invite(text)', 'fantasy_faceoff_answer(uuid, text, text)', 'fantasy_faceoff(uuid)',
    'fantasy_faceoff_call(uuid, integer, text)', 'fantasy_faceoff_say(uuid, text)', 'fantasy_faceoff_set_challenges(boolean)', 'fantasy_pilot_access()',
    'fantasy_admin_pilot()', 'fantasy_admin_set_pilot(text, boolean)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
revoke all on function public.fantasy_story_publish(integer, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.fantasy_story_publish(integer, integer, text, jsonb) to service_role;
revoke all on function public.fantasy_pilot_on_profile() from public, anon, authenticated;

/* ---------- Private files ---------- */
-- Pictures, voices and scenes. No policy for members: the app's server signs links after public.fantasy_story_files().
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('arena-story', 'arena-story', false, 20971520, array['image/webp', 'image/png', 'audio/mpeg', 'audio/mp4', 'video/mp4', 'application/pdf'])
on conflict (id) do update set public = false;

/* ---------- Platform Updates ---------- */
update public.platform_implementation_tasks set status = 'in_progress', progress = greatest(progress, 30)
 where title = 'Fantasy Arena pilot: episode 1 and friendly Face-Off' and status = 'planned';

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-25-fantasy-arena-pilot', now(), '/privacy'),
  ('terms', '2026-12-25-fantasy-arena-pilot', now(), '/terms')
on conflict (kind, version) do nothing;
