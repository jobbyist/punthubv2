-- Fantasy Arena pilot, Admin (owner's request, 25 Dec 2026: everything in the Arena, Story Mode included, is managed in Admin).
-- Seasons and episodes: create, edit, schedule, publish, unpublish, go back to an earlier version. Prices and free
-- entries. Payments: see them and give them back. Face-Off matches: see them and cancel one. Members: give the full
-- version, start a season over.
--
-- Every function checks for an admin with a two-factor sign-in and writes to the admin log. Nothing here turns the
-- pilot on. This repository is public: an episode's words live only in the private tables.

/* The working copy of an episode. Members never see it. Publishing turns it into a new version. */
create table if not exists public.fantasy_story_drafts (
  episode_id uuid primary key references public.fantasy_story_episodes(id) on delete cascade,
  pack jsonb not null check (jsonb_typeof(pack) = 'object' and pg_column_size(pack) < 1000000),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);
alter table public.fantasy_story_drafts enable row level security;
revoke all on public.fantasy_story_drafts from anon, authenticated;
grant select, insert, update, delete on public.fantasy_story_drafts to service_role;
create index if not exists fantasy_story_drafts_by_idx on public.fantasy_story_drafts(updated_by);

create or replace function private.arena_admin()
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.is_admin() or not private.mfa_ok() then raise exception 'not_admin' using errcode = '42501'; end if;
  return auth.uid();
end;
$$;
revoke all on function private.arena_admin() from public, anon, authenticated;

/** An episode is open when it is live, its time has come and its season is live too. Unpublishing either closes it to new
    starts; a member halfway through can still finish. */
create or replace function private.story_episode_open(e public.fantasy_story_episodes)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select e.version is not null and (private.is_admin() or (e.status = 'live' and (e.release_at is null or e.release_at <= now())
    and exists (select 1 from public.fantasy_story_seasons s where s.number = e.season and s.status = 'live')));
$$;
revoke all on function private.story_episode_open(public.fantasy_story_episodes) from public, anon, authenticated;

/* ---------- Seasons and episodes ---------- */

create or replace function public.fantasy_admin_story()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.arena_admin();
  return jsonb_build_object(
    'seasons', coalesce((select jsonb_agg(jsonb_build_object('number', s.number, 'title', s.title, 'status', s.status, 'content', s.content,
        'episodes', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'number', e.number, 'title', e.title, 'status', e.status,
            'release_at', e.release_at, 'version', e.version, 'draft_at', (select d.updated_at from public.fantasy_story_drafts d where d.episode_id = e.id),
            'versions', coalesce((select jsonb_agg(jsonb_build_object('version', v.version, 'at', v.created_at) order by v.version desc)
              from public.fantasy_story_versions v where v.episode_id = e.id), '[]'::jsonb),
            'started', (select count(distinct r.user_id) from public.fantasy_story_runs r join public.profiles p on p.id = r.user_id where r.episode_id = e.id and p.role <> 'admin'),
            'finished', (select count(distinct r.user_id) from public.fantasy_story_runs r join public.profiles p on p.id = r.user_id where r.episode_id = e.id and p.role <> 'admin' and r.finished_at is not null),
            'full', (select count(distinct r.user_id) from public.fantasy_story_runs r join public.profiles p on p.id = r.user_id where r.episode_id = e.id and p.role <> 'admin' and r.mode = 'full'))
          order by e.number) from public.fantasy_story_episodes e where e.season = s.number), '[]'::jsonb)) order by s.number)
      from public.fantasy_story_seasons s), '[]'::jsonb),
    'prices', jsonb_build_object(
      'episode', (select credits from public.credit_prices where feature = 'arena_episode'),
      'faceoff', (select credits from public.credit_prices where feature = 'arena_faceoff'),
      'free_entries', public.setting_int('faceoff_free_entries', 3),
      'open_limit', public.setting_int('faceoff_open_limit', 3)));
end;
$$;

/** Creates or changes a season. One season is live at a time: making one live puts the last one in the vault. */
create or replace function public.fantasy_admin_story_season(p_number integer, p_title text, p_status text, p_content jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.arena_admin();
  if p_number is null or p_number not between 1 and 99 or char_length(trim(coalesce(p_title, ''))) not between 1 and 80
     or p_status is null or p_status not in ('draft', 'live', 'vault')
     or p_content is null or jsonb_typeof(p_content) <> 'object' or pg_column_size(p_content) > 200000
     or jsonb_typeof(coalesce(p_content -> 'squad', '[]'::jsonb)) <> 'array' or jsonb_typeof(coalesce(p_content -> 'media', '{}'::jsonb)) <> 'object' then
    raise exception 'story_bad_season' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('story:seasons'));
  if p_status = 'live' then
    update public.fantasy_story_seasons set status = 'vault' where status = 'live' and number <> p_number;
  end if;
  insert into public.fantasy_story_seasons (number, title, status, content) values (p_number, trim(p_title), p_status, p_content)
  on conflict (number) do update set title = excluded.title, status = excluded.status, content = excluded.content;
  perform private.log_admin_action('fantasy_story_season', null, p_number::text, jsonb_build_object('status', p_status));
end;
$$;

/** Creates an episode (no id) or changes its name and number. */
create or replace function public.fantasy_admin_story_episode(p_id uuid, p_season integer, p_number integer, p_title text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v uuid;
begin
  perform private.arena_admin();
  if p_number is null or p_number not between 1 and 99 or char_length(trim(coalesce(p_title, ''))) not between 1 and 80
     or not exists (select 1 from public.fantasy_story_seasons where number = p_season) then
    raise exception 'story_bad_episode' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.fantasy_story_episodes where season = p_season and number = p_number and id is distinct from p_id) then
    raise exception 'story_number_taken' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into public.fantasy_story_episodes (season, number, title) values (p_season, p_number, trim(p_title)) returning id into v;
  else
    update public.fantasy_story_episodes set number = p_number, title = trim(p_title) where id = p_id and season = p_season returning id into v;
    if v is null then raise exception 'story_not_found' using errcode = 'P0001'; end if;
  end if;
  perform private.log_admin_action('fantasy_story_episode', null, v::text, jsonb_build_object('season', p_season, 'number', p_number));
  return v;
end;
$$;

/** Takes away a season with no episodes, or an episode nobody has played. */
create or replace function public.fantasy_admin_story_delete(p_season integer, p_episode uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.arena_admin();
  if p_episode is not null then
    perform 1 from public.fantasy_story_episodes where id = p_episode for update;
    if exists (select 1 from public.fantasy_story_runs where episode_id = p_episode) then raise exception 'story_in_use' using errcode = 'P0001'; end if;
    delete from public.fantasy_story_versions where episode_id = p_episode;
    delete from public.fantasy_story_episodes where id = p_episode;
  else
    perform 1 from public.fantasy_story_seasons where number = p_season for update;
    if exists (select 1 from public.fantasy_story_episodes where season = p_season)
       or exists (select 1 from public.fantasy_story_saves where season = p_season) then raise exception 'story_in_use' using errcode = 'P0001'; end if;
    delete from public.fantasy_story_seasons where number = p_season;
  end if;
  perform private.log_admin_action('fantasy_story_delete', null, coalesce(p_episode::text, p_season::text), '{}'::jsonb);
end;
$$;

/** An episode's words: the working copy if there is one, else the version members play. Or one version by number. */
create or replace function public.fantasy_admin_story_pack(p_episode uuid, p_version integer default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v jsonb;
begin
  perform private.arena_admin();
  if p_version is null then
    select jsonb_build_object('pack', pack, 'draft', true) into v from public.fantasy_story_drafts where episode_id = p_episode;
    if v is not null then return v; end if;
  end if;
  select jsonb_build_object('pack', x.pack, 'draft', false, 'version', x.version) into v
    from public.fantasy_story_versions x join public.fantasy_story_episodes e on e.id = x.episode_id
   where x.episode_id = p_episode and x.version = coalesce(p_version, e.version);
  return coalesce(v, jsonb_build_object('pack', null, 'draft', false));
end;
$$;

/** Keeps the working copy. No pack throws it away. */
create or replace function public.fantasy_admin_story_draft(p_episode uuid, p_pack jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v uuid := private.arena_admin();
begin
  if not exists (select 1 from public.fantasy_story_episodes where id = p_episode) then raise exception 'story_not_found' using errcode = 'P0001'; end if;
  if p_pack is null then
    delete from public.fantasy_story_drafts where episode_id = p_episode;
  else
    insert into public.fantasy_story_drafts (episode_id, pack, updated_by) values (p_episode, p_pack, v)
    on conflict (episode_id) do update set pack = excluded.pack, updated_at = now(), updated_by = v;
  end if;
end;
$$;

/** Turns the working copy into a new version. New runs use it; a member halfway through keeps the one they started. */
create or replace function public.fantasy_admin_story_publish(p_episode uuid)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare e public.fantasy_story_episodes; v_pack jsonb; v integer;
begin
  perform private.arena_admin();
  select * into e from public.fantasy_story_episodes where id = p_episode for update;
  delete from public.fantasy_story_drafts where episode_id = p_episode returning pack into v_pack;
  if v_pack is null then raise exception 'story_no_draft' using errcode = 'P0001'; end if;
  if coalesce(jsonb_typeof(v_pack -> 'scenes'), '') <> 'object' then raise exception 'story_bad_pack' using errcode = 'P0001'; end if;
  v := public.fantasy_story_publish(e.season, e.number, e.title, v_pack);
  perform private.log_admin_action('fantasy_story_publish', null, p_episode::text, jsonb_build_object('version', v));
  return v;
end;
$$;

/** Opens an episode now or on a date, closes it, or goes back to an earlier version. */
create or replace function public.fantasy_admin_story_release(p_episode uuid, p_status text, p_release_at timestamptz, p_version integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare e public.fantasy_story_episodes;
begin
  perform private.arena_admin();
  select * into e from public.fantasy_story_episodes where id = p_episode for update;
  if not found then raise exception 'story_not_found' using errcode = 'P0001'; end if;
  if p_status is null or p_status not in ('draft', 'live') then raise exception 'story_bad_episode' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.fantasy_story_versions where episode_id = p_episode and version = coalesce(p_version, e.version)) then
    if p_status = 'live' or p_version is not null then raise exception 'story_no_version' using errcode = 'P0001'; end if;
  end if;
  update public.fantasy_story_episodes set status = p_status, release_at = p_release_at, version = coalesce(p_version, version) where id = p_episode;
  perform private.log_admin_action('fantasy_story_release', null, p_episode::text,
    jsonb_build_object('status', p_status, 'release_at', p_release_at, 'version', coalesce(p_version, e.version)));
end;
$$;

/** Every private file that a version, a working copy or a season uses. Those can't be removed. */
create or replace function public.fantasy_admin_story_files_in_use()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.arena_admin();
  return coalesce((select jsonb_agg(distinct p) from (
      select m.value ->> 'path' p from public.fantasy_story_versions v, jsonb_each(coalesce(v.pack -> 'media', '{}'::jsonb)) m
      union select m.value ->> 'path' p from public.fantasy_story_drafts d, jsonb_each(coalesce(d.pack -> 'media', '{}'::jsonb)) m
      union select m.value p from public.fantasy_story_seasons s, jsonb_each_text(coalesce(s.content -> 'media', '{}'::jsonb)) m) x where p is not null), '[]'::jsonb);
end;
$$;

/* ---------- Prices ---------- */

create or replace function public.fantasy_admin_pilot_prices(p_episode integer, p_faceoff integer, p_free_entries integer, p_open_limit integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v uuid := private.arena_admin();
begin
  if p_episode is null or p_episode not between 1 and 50 or p_faceoff is null or p_faceoff not between 1 and 20
     or p_free_entries is null or p_free_entries not between 0 and 100 or p_open_limit is null or p_open_limit not between 1 and 20 then
    raise exception 'pilot_bad_price' using errcode = 'P0001';
  end if;
  update public.credit_prices set credits = p_episode where feature = 'arena_episode';
  if not found then raise exception 'pilot_bad_price' using errcode = 'P0001'; end if;
  update public.credit_prices set credits = p_faceoff where feature = 'arena_faceoff';
  if not found then raise exception 'pilot_bad_price' using errcode = 'P0001'; end if;
  insert into public.app_settings (key, value, updated_by) values ('faceoff_free_entries', p_free_entries::text, v), ('faceoff_open_limit', p_open_limit::text, v)
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = v;
  perform private.log_admin_action('fantasy_pilot_prices', null, 'arena',
    jsonb_build_object('episode', p_episode, 'faceoff', p_faceoff, 'free_entries', p_free_entries, 'open_limit', p_open_limit));
end;
$$;

/* ---------- Payments, matches and members ---------- */

/** The latest payments, Face-Off matches and, for one member, their episodes. No username means everyone's. */
create or replace function public.fantasy_admin_pilot_activity(p_username text default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v uuid;
begin
  perform private.arena_admin();
  if nullif(trim(p_username), '') is not null then
    select id into v from public.profiles where lower(username::text) = lower(trim(leading '@' from trim(p_username)));
    if v is null then raise exception 'member_not_found' using errcode = 'P0001'; end if;
  end if;
  return jsonb_build_object(
    'payments', coalesce((select jsonb_agg(to_jsonb(x) order by x.at desc) from (
        select y.user_id, p.username::text username, y.feature, y.ref_id ref, y.credits, y.pro, y.at, y.refunded from (
          select l.user_id, l.feature, l.ref_id, -l.credits credits, false pro, l.created_at at,
                 exists (select 1 from public.credit_ledger r where r.user_id = l.user_id and r.kind = 'refund' and r.ref_id = l.ref_id) refunded
            from public.credit_ledger l where l.kind = 'spend' and l.feature in ('arena_episode', 'arena_faceoff') and (v is null or l.user_id = v)
          union all
          select u.user_id, u.feature, u.ref_id, u.credits, true, u.used_at, false
            from public.pro_usage u where u.feature in ('arena_episode', 'arena_faceoff') and (v is null or u.user_id = v)) y
        join public.profiles p on p.id = y.user_id order by y.at desc limit 50) x), '[]'::jsonb),
    'matches', coalesce((select jsonb_agg(to_jsonb(x) order by x.at desc) from (
        select f.id, a.username::text challenger, b.username::text opponent, f.status, f.moment, f.challenger_goals, f.opponent_goals, f.winner, f.forfeit, f.created_at at
          from public.fantasy_faceoffs f join public.profiles a on a.id = f.challenger left join public.profiles b on b.id = f.opponent
         where f.kind = 'friend' and (v is null or v in (f.challenger, f.opponent)) order by f.created_at desc limit 50) x), '[]'::jsonb),
    'member', case when v is null then null else (select jsonb_build_object('user_id', p.id, 'username', p.username, 'can_play', private.fantasy_can_play(p.id),
        'points', private.arena_points(p.id), 'free_left', private.faceoff_free_left(p.id),
        'episodes', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'season', e.season, 'number', e.number, 'title', e.title,
            'full', private.story_owns_full(p.id, e.id),
            'runs', (select count(*) from public.fantasy_story_runs r where r.user_id = p.id and r.episode_id = e.id),
            'finished', exists (select 1 from public.fantasy_story_unlocks k where k.user_id = p.id and k.kind = 'episode' and k.key = e.id::text)) order by e.season, e.number)
          from public.fantasy_story_episodes e where e.version is not null), '[]'::jsonb))
      from public.profiles p where p.id = v) end);
end;
$$;

/** Gives one payment back, once. The member keeps what they opened, and hears about it in their notifications. */
create or replace function public.fantasy_admin_pilot_refund(p_user uuid, p_ref text, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.arena_admin();
  if char_length(trim(coalesce(p_reason, ''))) not between 5 and 200 then raise exception 'reason_length' using errcode = 'P0001'; end if;
  if p_ref is null or p_ref !~ '^arena_(episode|faceoff):' or not private.arena_refund(p_user, p_ref, trim(p_reason)) then
    raise exception 'pilot_no_refund' using errcode = 'P0001';
  end if;
  if p_ref like 'arena\_faceoff:%' then
    update public.fantasy_faceoff_entries set returned_at = now() where user_id = p_user and returned_at is null and faceoff_id::text = substr(p_ref, 15);
  end if;
  insert into public.notifications (title, message, category, target_url, audience, recipient_id, published_at)
  values ('Your credits are back', left('We returned your Fantasy Arena credits. ' || trim(p_reason), 400), 'fantasy', '/fantasy-arena/play', 'all', p_user, now());
  perform private.log_admin_action('fantasy_pilot_refund', p_user, p_ref, jsonb_build_object('reason', trim(p_reason)));
end;
$$;

/** Cancels a Face-Off, finished or not. Both entries go back, free ones too, and it no longer counts between the two. */
create or replace function public.fantasy_admin_faceoff_cancel(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare f public.fantasy_faceoffs;
begin
  perform private.arena_admin();
  if char_length(trim(coalesce(p_reason, ''))) not between 5 and 200 then raise exception 'reason_length' using errcode = 'P0001'; end if;
  select * into f from public.fantasy_faceoffs where id = p_id and kind = 'friend' for update;
  if not found or f.status not in ('pending', 'active', 'finished') then raise exception 'faceoff_gone' using errcode = 'P0001'; end if;
  if f.status = 'finished' then
    -- faceoff_close only closes an open match, so open it again first, in the same step.
    update public.fantasy_faceoffs set status = 'active', winner = null, forfeit = false where id = p_id;
  end if;
  perform private.faceoff_close(p_id, 'cancelled', trim(p_reason));
  perform private.faceoff_note(u, 'Your Face-Off was cancelled', 'We cancelled it and gave both entries back. ' || trim(p_reason), p_id)
    from unnest(array[f.challenger, f.opponent]) u where u is not null;
  perform private.log_admin_action('fantasy_faceoff_cancel', f.challenger, p_id::text, jsonb_build_object('reason', trim(p_reason), 'was', f.status));
end;
$$;

/** Gives a member the full version of an episode without paying. */
create or replace function public.fantasy_admin_story_give(p_user uuid, p_episode uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.arena_admin();
  if not private.fantasy_can_play(p_user) then raise exception 'member_not_eligible' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('story:' || p_user::text));
  if private.story_owns_full(p_user, p_episode) then return; end if;
  update public.fantasy_story_runs set mode = 'full' where user_id = p_user and episode_id = p_episode and status = 'playing';
  if not found then
    insert into public.fantasy_story_runs (user_id, episode_id, version_id, mode)
    select p_user, e.id, v.id, 'full' from public.fantasy_story_episodes e join public.fantasy_story_versions v on v.episode_id = e.id and v.version = e.version where e.id = p_episode;
    if not found then raise exception 'story_no_version' using errcode = 'P0001'; end if;
  end if;
  perform private.log_admin_action('fantasy_story_give', p_user, p_episode::text, '{}'::jsonb);
end;
$$;

/** Starts a season over for one member: progress, rewards and stat steps go, what they paid for stays open. */
create or replace function public.fantasy_admin_story_restart(p_user uuid, p_season integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.arena_admin();
  perform pg_advisory_xact_lock(hashtext('story:' || p_user::text));
  update public.fantasy_story_runs r set status = 'left' from public.fantasy_story_episodes e
   where e.id = r.episode_id and e.season = p_season and r.user_id = p_user and r.status <> 'left';
  delete from public.fantasy_story_unlocks u where u.user_id = p_user and (
      (u.kind = 'episode' and u.key in (select id::text from public.fantasy_story_episodes where season = p_season))
      or exists (select 1 from public.fantasy_story_versions v join public.fantasy_story_episodes e on e.id = v.episode_id
                  where e.season = p_season and coalesce(v.pack #> array['award', u.kind || 's'], '[]'::jsonb) ? u.key));
  delete from public.fantasy_story_saves where user_id = p_user and season = p_season;
  delete from public.fantasy_story_stats t using public.fantasy_story_seasons s
   where s.number = p_season and t.user_id = p_user and exists (select 1 from jsonb_array_elements(coalesce(s.content -> 'squad', '[]'::jsonb)) q where q ->> 'slug' = t.player);
  perform private.log_admin_action('fantasy_story_restart', p_user, p_season::text, '{}'::jsonb);
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['fantasy_admin_story()', 'fantasy_admin_story_season(integer, text, text, jsonb)', 'fantasy_admin_story_episode(uuid, integer, integer, text)',
    'fantasy_admin_story_delete(integer, uuid)', 'fantasy_admin_story_pack(uuid, integer)', 'fantasy_admin_story_draft(uuid, jsonb)', 'fantasy_admin_story_publish(uuid)',
    'fantasy_admin_story_release(uuid, text, timestamptz, integer)', 'fantasy_admin_story_files_in_use()', 'fantasy_admin_pilot_prices(integer, integer, integer, integer)',
    'fantasy_admin_pilot_activity(text)', 'fantasy_admin_pilot_refund(uuid, text, text)', 'fantasy_admin_faceoff_cancel(uuid, text)',
    'fantasy_admin_story_give(uuid, uuid)', 'fantasy_admin_story_restart(uuid, integer)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
