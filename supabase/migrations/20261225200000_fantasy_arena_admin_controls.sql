-- Fantasy Arena: early access by group, admin controls and portraits for every player (owner, 25 Dec 2026).

/* ---------- Who can play ---------- */

-- Founding Members, brand ambassadors and Puntr Pro members get in without being added by hand. Each group has its own
-- switch in Admin > Fantasy Arena. It is worked out live from the member's standing, so no list of names is kept.
insert into public.app_settings (key, value) values
  ('fantasy_early_founding', 'true'), ('fantasy_early_ambassador', 'true'), ('fantasy_early_pro', 'true'),
  ('fantasy_soccer_paused', 'false')
on conflict (key) do nothing;

create or replace function private.fantasy_setting(p_key text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select value = 'true' from public.app_settings where key = p_key), false);
$$;

/** The early-access groups a member belongs to, whether or not the group's switch is on. */
create or replace function private.fantasy_groups(p public.profiles)
returns text[] language sql stable security definer set search_path = public, pg_temp as $$
  select array_remove(array[
    case when p.founding_number is not null then 'founding' end,
    case when exists (select 1 from public.marketing_ambassadors a
                       where a.user_id = p.id and not a.is_demo and a.status in ('invited', 'trial', 'active', 'completed')) then 'ambassador' end,
    case when p.account_type = 'pro' or public.has_entitlement(p.id, 'pro') then 'pro' end], null);
$$;

/** 18+, human, in good standing and not on a break; then admin, added by hand, in an early-access group, or open to all. */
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
       and (p.role = 'admin'
            or private.fantasy_setting('fantasy_arena_open')
            or exists (select 1 from public.fantasy_access a where a.user_id = p.id)
            or exists (select 1 from unnest(private.fantasy_groups(p)) g where private.fantasy_setting('fantasy_early_' || g)))
  );
$$;

/* ---------- Corrections and reports ---------- */

create table if not exists public.fantasy_corrections (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.fantasy_rounds(id) on delete cascade,
  fixture_id uuid not null references public.fantasy_fixtures(id) on delete cascade,
  action text not null check (action in ('added', 'removed')),
  event jsonb not null,
  reason text not null check (char_length(reason) between 5 and 200),
  admin_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists fantasy_corrections_round_idx on public.fantasy_corrections(round_id);
create index if not exists fantasy_corrections_fixture_idx on public.fantasy_corrections(fixture_id);
create index if not exists fantasy_corrections_admin_idx on public.fantasy_corrections(admin_id);

/* A player says a result looks wrong. One per member per round; only the member and admins see it. */
create table if not exists public.fantasy_reports (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.fantasy_rounds(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (char_length(message) between 5 and 500),
  status text not null default 'open' check (status in ('open', 'corrected', 'stands')),
  reply text check (char_length(reply) <= 500),
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (round_id, user_id)
);
create index if not exists fantasy_reports_user_idx on public.fantasy_reports(user_id);
create index if not exists fantasy_reports_resolved_by_idx on public.fantasy_reports(resolved_by);
create index if not exists fantasy_reports_open_idx on public.fantasy_reports(created_at) where status = 'open';

alter table public.fantasy_corrections enable row level security;
alter table public.fantasy_reports enable row level security;
revoke all on public.fantasy_corrections, public.fantasy_reports from anon, authenticated;
create policy fantasy_corrections_admin on public.fantasy_corrections for select to authenticated using ((select private.is_admin()));
create policy fantasy_reports_own on public.fantasy_reports for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

/* ---------- Playing, pausing and scoring ---------- */

create or replace function private.fantasy_paused()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select private.fantasy_setting('fantasy_soccer_paused');
$$;

/** Matches the match engine still has to play. */
create or replace function private.fantasy_waiting()
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.fantasy_fixtures f join public.fantasy_rounds r on r.id = f.round_id
   where r.status = 'locked' and f.events is null;
$$;

/** The match minute now: null until the round has locked, 0 to 89 while playing, 90 when it is over. */
create or replace function private.fantasy_minute(p_round public.fantasy_rounds)
returns integer language sql stable set search_path = public, pg_temp as $$
  select case when p_round.status = 'final' then 90
              when p_round.status = 'open' or now() < p_round.locks_at then null
              else least(90, floor(extract(epoch from now() - p_round.locks_at) * 90 / p_round.match_seconds)::integer) end;
$$;

/** Points, places and head to head results of one round, from its match events. Running it again gives the same answer. */
create or replace function private.fantasy_score(p_round public.fantasy_rounds)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.fantasy_rounds
     set status = 'final', final_at = coalesce(final_at, now()),
         player_points = coalesce((select jsonb_object_agg(player, points) from private.fantasy_points_at(p_round.id, 90)), '{}'::jsonb)
   where id = p_round.id;
  with ranked as (
    select e.id, private.fantasy_five_points(p_round.id, 90, e.players, e.captain) pts from public.fantasy_entries e where e.round_id = p_round.id)
  update public.fantasy_entries e set points = ranked.pts, rank = (select count(*) + 1 from ranked o where o.pts > ranked.pts)
    from ranked where ranked.id = e.id;
  update public.fantasy_matchups m
     set a_points = (select points from public.fantasy_entries where round_id = p_round.id and user_id = m.a),
         b_points = (select points from public.fantasy_entries where round_id = p_round.id and user_id = m.b)
   where m.round_id = p_round.id;
end;
$$;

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
    perform private.fantasy_score(v);
    if v.kind = 'cup' then perform private.fantasy_settle_cup(v); end if;
    perform private.fantasy_award(v);
  end loop;

  -- Paused: matches already under way finish and are scored, and nothing new kicks off.
  if private.fantasy_paused() then return private.fantasy_waiting(); end if;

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
  return private.fantasy_waiting();
end;
$$;

create or replace function public.fantasy_join_sprint()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_squad public.fantasy_squads;
  v_round uuid;
  v_at timestamptz;
begin
  if private.fantasy_paused() then raise exception 'arena_paused'; end if;
  perform private.fantasy_advance();
  select * into v_squad from public.fantasy_squads where user_id = v_user;
  if v_squad.user_id is null then raise exception 'no_squad'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_sprint'));
  select id into v_round from public.fantasy_rounds where kind = 'sprint' and status = 'open' and locks_at > clock_timestamp() order by locks_at limit 1;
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

create or replace function public.fantasy_join_cup()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_squad public.fantasy_squads;
  v_cup uuid;
begin
  if private.fantasy_paused() then raise exception 'arena_paused'; end if;
  perform private.fantasy_advance();
  select * into v_squad from public.fantasy_squads where user_id = v_user;
  if v_squad.user_id is null then raise exception 'no_squad'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_cup'));
  select c.id into v_cup from public.fantasy_cups c join public.fantasy_cup_entries e on e.cup_id = c.id and e.user_id = v_user
   where c.status = 'open' and c.starts_at > clock_timestamp() limit 1;
  if v_cup is not null then return v_cup; end if;
  select c.id into v_cup from public.fantasy_cups c where c.status = 'open' and c.starts_at > clock_timestamp()
     and (select count(*) from public.fantasy_cup_entries e where e.cup_id = c.id) < 8 order by c.starts_at, c.number limit 1;
  if v_cup is null then v_cup := private.fantasy_make_cup(private.fantasy_next_cup_at(), 600, 300); end if;
  insert into public.fantasy_cup_entries (cup_id, user_id, players, captain) values (v_cup, v_user, v_squad.players, v_squad.captain);
  return v_cup;
end;
$$;

create or replace function public.fantasy_admin_quick_sprint()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_round uuid;
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  perform private.fantasy_guard();
  if private.fantasy_paused() then raise exception 'arena_paused'; end if;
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

create or replace function public.fantasy_admin_quick_cup()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cup uuid;
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  perform private.fantasy_guard();
  if private.fantasy_paused() then raise exception 'arena_paused'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_cup'));
  select id into v_cup from public.fantasy_cups where status = 'open' and starts_at between now() and now() + interval '3 minutes' limit 1;
  if v_cup is not null then return v_cup; end if;
  v_cup := private.fantasy_make_cup(now() + interval '2 minutes', 180, 150);
  perform private.log_admin_action('fantasy_quick_cup', null, v_cup::text, '{}'::jsonb);
  return v_cup;
end;
$$;

/** A member who played may report a finished round for seven days, once. */
create or replace function private.fantasy_can_report(p_round public.fantasy_rounds, p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p_round.status = 'final' and p_round.final_at > now() - interval '7 days'
     and exists (select 1 from public.fantasy_entries where round_id = p_round.id and user_id = p_user)
     and not exists (select 1 from public.fantasy_reports where round_id = p_round.id and user_id = p_user);
$$;

create or replace function public.fantasy_report_round(p_round uuid, p_message text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v public.fantasy_rounds;
begin
  select * into v from public.fantasy_rounds where id = p_round;
  if v.id is null or not private.fantasy_can_report(v, v_user) then raise exception 'report_closed'; end if;
  if char_length(trim(coalesce(p_message, ''))) not between 5 and 500 then raise exception 'report_length'; end if;
  insert into public.fantasy_reports (round_id, user_id, message) values (p_round, v_user, trim(p_message))
  on conflict (round_id, user_id) do nothing;
end;
$$;

/** One round as it stands this minute, with any corrections and the member's own report. */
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
    'corrections', coalesce((select jsonb_agg(jsonb_build_object('action', c.action, 'event', c.event, 'reason', c.reason, 'at', c.created_at) order by c.created_at desc)
      from public.fantasy_corrections c where c.round_id = v.id), '[]'::jsonb),
    'can_report', private.fantasy_can_report(v, v_user),
    'report', (select jsonb_build_object('message', d.message, 'status', d.status, 'reply', d.reply, 'at', d.created_at)
      from public.fantasy_reports d where d.round_id = v.id and d.user_id = v_user),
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

/** What the page needs to choose between the landing page and the Arena, and whether rounds are paused. */
create or replace function public.fantasy_my_access()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'can_play', auth.uid() is not null and private.fantasy_can_play(auth.uid()) and private.mfa_ok(),
    'paused', private.fantasy_paused());
$$;

/* ---------- Admin ---------- */

create or replace function private.fantasy_admin()
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.is_admin() or not private.mfa_ok() then raise exception 'not_admin' using errcode = '42501'; end if;
end;
$$;

create or replace function public.fantasy_admin_access()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_admin();
  return jsonb_build_object(
    'open', private.fantasy_setting('fantasy_arena_open'),
    'weekly_predictors', (select count(distinct d.user_id) from public.predictions d
                            join public.profiles p on p.id = d.user_id
                           where d.created_at > now() - interval '7 days'
                             and not p.is_ai_participant and p.role <> 'admin'),
    'waiting', (select count(*) from public.feature_interest where feature = 'fantasy_arena'),
    'can_play', (select count(*) from public.profiles p where not p.is_ai_participant and private.fantasy_can_play(p.id)),
    'groups', (select jsonb_agg(jsonb_build_object('key', g.key, 'on', private.fantasy_setting('fantasy_early_' || g.key),
          'members', (select count(*) from public.profiles p where not p.is_ai_participant and g.key = any (private.fantasy_groups(p)))) order by g.n)
        from (values (1, 'founding'), (2, 'ambassador'), (3, 'pro')) g(n, key)),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', p.id, 'username', p.username::text, 'display_name', p.display_name,
               'added_at', a.created_at, 'can_play', private.fantasy_can_play(p.id)) order by a.created_at desc)
        from public.fantasy_access a join public.profiles p on p.id = a.user_id), '[]'::jsonb));
end;
$$;

create or replace function public.fantasy_admin_set_group(p_group text, p_on boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_admin();
  if p_group is null or p_group not in ('founding', 'ambassador', 'pro') then raise exception 'unknown_group'; end if;
  update public.app_settings set value = case when p_on then 'true' else 'false' end, updated_at = now(), updated_by = auth.uid()
   where key = 'fantasy_early_' || p_group;
  perform private.log_admin_action('fantasy_early_group_changed', null, p_group, jsonb_build_object('on', p_on));
end;
$$;

/**
 * Pauses or starts football. Matches under way always finish. On starting again, anything that should have kicked off
 * during the pause gets a new time, so nobody's round is lost: daily rounds move on by whole days, sprints and cups
 * kick off ten minutes from now.
 */
create or replace function public.fantasy_admin_set_paused(p_paused boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_admin();
  perform pg_advisory_xact_lock(hashtext('fantasy_advance'));
  if p_paused is null or p_paused = private.fantasy_paused() then return; end if;
  if p_paused then
    -- What was due before the pause still kicks off.
    perform private.fantasy_advance();
  else
    update public.fantasy_rounds r
       set locks_at = r.locks_at + make_interval(days => d.days)
      from (select ceil(extract(epoch from now() + interval '10 minutes' - min(locks_at)) / 86400)::integer days
              from public.fantasy_rounds where kind = 'league' and status = 'open') d
     where r.kind = 'league' and r.status = 'open' and d.days > 0;
    update public.fantasy_rounds r set locks_at = now() + make_interval(mins => 9 + d.n)
      from (select id, row_number() over (order by locks_at)::integer n from public.fantasy_rounds
             where kind = 'sprint' and status = 'open' and locks_at <= now()) d where d.id = r.id;
    update public.fantasy_rounds r
       set locks_at = r.locks_at + (now() + interval '10 minutes' - d.first)
      from (select cup_id, min(locks_at) first from public.fantasy_rounds where kind = 'cup' and status = 'open' group by cup_id) d
     where r.cup_id = d.cup_id and r.status = 'open' and d.first <= now();
    update public.fantasy_cups c set starts_at = r.locks_at
      from public.fantasy_rounds r where r.cup_id = c.id and r.stage = 1 and c.status = 'open';
  end if;
  update public.app_settings set value = case when p_paused then 'true' else 'false' end, updated_at = now(), updated_by = auth.uid()
   where key = 'fantasy_soccer_paused';
  perform private.log_admin_action('fantasy_paused_changed', null, 'soccer', jsonb_build_object('paused', p_paused));
end;
$$;

/** The control room: state of play, the latest rounds and the reports that need an answer. Also moves due rounds on. */
create or replace function public.fantasy_admin_overview()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_pending integer;
begin
  perform private.fantasy_admin();
  v_pending := private.fantasy_advance();
  return jsonb_build_object('needs_engine', v_pending > 0, 'paused', private.fantasy_paused(),
    'squads', (select count(*) from public.fantasy_squads),
    'played_7d', (select count(distinct e.user_id) from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
                   where e.user_id is not null and r.status <> 'open' and r.locks_at > now() - interval '7 days'),
    'next_at', (select min(locks_at) from public.fantasy_rounds where kind = 'league' and status = 'open'),
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'season', x.season, 'number', x.number, 'stage', x.stage,
          'status', x.status, 'locks_at', x.locks_at,
          'entries', (select count(*) from public.fantasy_entries e where e.round_id = x.id and e.user_id is not null),
          'corrections', (select count(*) from public.fantasy_corrections c where c.round_id = x.id)) order by x.locks_at desc)
        from (select * from public.fantasy_rounds r
               where r.status <> 'open' or r.locks_at < now() + interval '26 hours' order by r.locks_at desc limit 40) x), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'round_id', d.round_id, 'kind', r.kind, 'number', r.number,
          'name', p.display_name, 'username', p.username::text, 'message', d.message, 'status', d.status, 'reply', d.reply, 'at', d.created_at)
          order by (d.status = 'open') desc, d.created_at desc)
        from (select * from public.fantasy_reports order by (status = 'open') desc, created_at desc limit 50) d
        join public.fantasy_rounds r on r.id = d.round_id join public.profiles p on p.id = d.user_id), '[]'::jsonb));
end;
$$;

/** Every event of a round, for checking and correcting it. */
create or replace function public.fantasy_admin_round(p_round uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v public.fantasy_rounds;
begin
  perform private.fantasy_admin();
  select * into v from public.fantasy_rounds where id = p_round;
  if v.id is null then raise exception 'round_not_found'; end if;
  return jsonb_build_object('id', v.id, 'kind', v.kind, 'number', v.number, 'status', v.status, 'locks_at', v.locks_at,
    'fixtures', (select jsonb_agg(jsonb_build_object('id', f.id, 'home', f.home, 'away', f.away, 'home_score', f.home_score, 'away_score', f.away_score,
        'engine', f.engine, 'seed', f.seed, 'events', coalesce(f.events, '[]'::jsonb),
        'players', (select jsonb_agg(jsonb_build_object('slug', p.slug, 'club', p.club, 'name', p.name, 'position', p.position) order by p.club, p.shirt)
                      from public.fantasy_players p where p.club in (f.home, f.away))) order by f.home) from public.fantasy_fixtures f where f.round_id = v.id),
    'clubs', (select jsonb_object_agg(slug, name) from public.fantasy_clubs),
    'corrections', coalesce((select jsonb_agg(jsonb_build_object('fixture_id', c.fixture_id, 'action', c.action, 'event', c.event, 'reason', c.reason, 'at', c.created_at,
        'by', (select display_name from public.profiles where id = c.admin_id)) order by c.created_at desc)
      from public.fantasy_corrections c where c.round_id = v.id), '[]'::jsonb));
end;
$$;

/**
 * Takes one event out of a finished match, or adds one, then works the whole round out again: score, points, places,
 * head to head and the season table. The reason is shown to everyone who played. A cup result stands, because the
 * next round of the cup was drawn from it.
 */
create or replace function public.fantasy_admin_correct(p_fixture uuid, p_action text, p_event jsonb, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v public.fantasy_fixtures;
  v_round public.fantasy_rounds;
  v_at integer;
  v_event jsonb;
begin
  perform private.fantasy_admin();
  select * into v from public.fantasy_fixtures where id = p_fixture for update;
  select * into v_round from public.fantasy_rounds where id = v.round_id;
  if v_round.id is null or v_round.status <> 'final' or v.events is null then raise exception 'round_not_final'; end if;
  if v_round.kind = 'cup' then raise exception 'cup_stands'; end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 5 and 200 then raise exception 'reason_length'; end if;
  if p_action = 'removed' then
    select (n - 1)::integer, e into v_at, v_event from jsonb_array_elements(v.events) with ordinality x(e, n) where e = p_event order by n limit 1;
    if v_at is null then raise exception 'event_not_found'; end if;
    v.events := v.events - v_at;
  elsif p_action = 'added' then
    v_event := jsonb_build_object('m', (p_event ->> 'm')::integer, 't', p_event ->> 't', 'c', p_event ->> 'c', 'p', p_event ->> 'p', 'v', (p_event ->> 'v')::integer);
    if v_event ->> 't' not in ('goal', 'assist', 'clean_sheet', 'saves', 'yellow', 'red', 'own_goal')
       or v_event ->> 't' is null or coalesce((v_event ->> 'm')::integer, -1) not between 1 and 90
       or coalesce((v_event ->> 'v')::integer, 99) not between -10 and 10
       or not exists (select 1 from public.fantasy_players where slug = v_event ->> 'p' and club = v_event ->> 'c' and club in (v.home, v.away)) then
      raise exception 'event_invalid';
    end if;
    select jsonb_agg(e order by (e ->> 'm')::integer, n) into v.events
      from jsonb_array_elements(v.events || v_event) with ordinality x(e, n);
  else
    raise exception 'event_invalid';
  end if;
  update public.fantasy_fixtures
     set events = v.events,
         home_score = (select count(*) from jsonb_array_elements(v.events) e where (e ->> 't' = 'goal' and e ->> 'c' = v.home) or (e ->> 't' = 'own_goal' and e ->> 'c' = v.away)),
         away_score = (select count(*) from jsonb_array_elements(v.events) e where (e ->> 't' = 'goal' and e ->> 'c' = v.away) or (e ->> 't' = 'own_goal' and e ->> 'c' = v.home))
   where id = v.id;
  insert into public.fantasy_corrections (round_id, fixture_id, action, event, reason, admin_id)
    values (v_round.id, v.id, p_action, v_event, trim(p_reason), auth.uid());
  perform private.fantasy_score(v_round);
  perform private.fantasy_award(v_round);
  perform private.log_admin_action('fantasy_result_corrected', null, v.id::text, jsonb_build_object('action', p_action, 'event', v_event, 'reason', trim(p_reason)));
end;
$$;

create or replace function public.fantasy_admin_answer_report(p_report uuid, p_status text, p_reply text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid;
begin
  perform private.fantasy_admin();
  if p_status is null or p_status not in ('corrected', 'stands') then raise exception 'event_invalid'; end if;
  if char_length(trim(coalesce(p_reply, ''))) not between 5 and 500 then raise exception 'reason_length'; end if;
  update public.fantasy_reports set status = p_status, reply = trim(p_reply), resolved_by = auth.uid(), resolved_at = now()
   where id = p_report returning user_id into v_user;
  if v_user is null then raise exception 'round_not_found'; end if;
  perform private.log_admin_action('fantasy_report_answered', v_user, p_report::text, jsonb_build_object('status', p_status));
end;
$$;

create or replace function public.fantasy_on_anonymise()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.username::text like 'deleted-%' and old.username::text not like 'deleted-%' then
    delete from public.fantasy_squads where user_id = new.id;
    delete from public.fantasy_access where user_id = new.id;
    delete from public.fantasy_badges where user_id = new.id;
    delete from public.fantasy_reports where user_id = new.id;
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
    'reports', coalesce((select jsonb_agg(jsonb_build_object('kind', r.kind, 'number', r.number, 'message', d.message, 'status', d.status, 'reply', d.reply, 'sent_at', d.created_at) order by d.created_at)
      from public.fantasy_reports d join public.fantasy_rounds r on r.id = d.round_id where d.user_id = auth.uid()), '[]'::jsonb),
    'badges', coalesce((select jsonb_agg(jsonb_build_object('badge', badge, 'earned_at', earned_at) order by earned_at) from public.fantasy_badges where user_id = auth.uid()), '[]'::jsonb)));
$$;

revoke all on function private.fantasy_setting(text), private.fantasy_groups(public.profiles), private.fantasy_paused(), private.fantasy_waiting(),
  private.fantasy_score(public.fantasy_rounds), private.fantasy_can_report(public.fantasy_rounds, uuid), private.fantasy_admin()
  from public, anon, authenticated;
revoke all on function public.fantasy_report_round(uuid, text), public.fantasy_admin_set_group(text, boolean), public.fantasy_admin_set_paused(boolean),
  public.fantasy_admin_overview(), public.fantasy_admin_round(uuid), public.fantasy_admin_correct(uuid, text, jsonb, text),
  public.fantasy_admin_answer_report(uuid, text, text) from public, anon;
grant execute on function public.fantasy_report_round(uuid, text), public.fantasy_admin_set_group(text, boolean), public.fantasy_admin_set_paused(boolean),
  public.fantasy_admin_overview(), public.fantasy_admin_round(uuid), public.fantasy_admin_correct(uuid, text, jsonb, text),
  public.fantasy_admin_answer_report(uuid, text, text) to authenticated;

/* ---------- Portraits ---------- */

-- Every player now has a portrait, drawn in the style of the owner's six: public/fantasy/player-<slug>.webp.
update public.fantasy_players set portrait = slug where portrait is null;

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-25-fantasy-arena-groups', now(), '/privacy'),
  ('terms', '2026-12-25-fantasy-arena-groups', now(), '/terms')
on conflict (kind, version) do nothing;
