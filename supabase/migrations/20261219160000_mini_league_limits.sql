-- Bigger Mini-Leagues for office pools, Phase 1 (owner approved all five plan decisions, 19 Dec 2026).
-- Plan: "Puntr: bigger Mini-Leagues for office pools (implementation plan)".
--
-- 1. Limits live in app_settings so an admin can change them without a release:
--    join up to 10 leagues, captain up to 5, private leagues of up to 100 members, league PuntPoints paid for at most
--    3 leagues a week. Public leagues (public_key set: Festive League, PSL Season League) never use up a slot.
-- 2. join_league now counts the member's leagues too (before, only create_league did, so invite links had no limit).
-- 3. Coded errors (limit_memberships, limit_captained, limit_daily_create, limit_daily_join, league_full) replace
--    English text, so the app maps them by code.
-- 4. Abuse controls from the plan: at most 3 new leagues and 20 joins a member in 24 hours.
-- 5. Weekly league bonus: a member is paid the +5 league PuntPoints for their best 3 leagues of the week (by points)
--    and at most one league_week_win a week.
-- 6. Moved pools ("Bring your pool over", 19 Dec) start at the same private-league size as any Mini-League (100),
--    instead of 30 or 50; Admin > Leagues can still set any league's cap up to 2,000.
-- 7. Leagues made with admin_create_public_league get a public key, so they count as public.
-- Nothing here changes existing public leagues, scoring, the giveaway (best league only) or Simple score.

insert into public.app_settings (key, value) values
  ('league_max_memberships', '10'),
  ('league_max_captained', '5'),
  ('league_default_max_members', '100'),
  ('league_bonus_max_leagues', '3')
on conflict (key) do nothing;

alter table public.leagues alter column max_members set default 100;

create index if not exists league_members_user_active_idx
  on public.league_members (user_id) where left_at is null;
create index if not exists league_join_events_user_time_idx
  on public.league_join_events (user_id, joined_at desc);

-- Private (non-public), active leagues a member is in.
create or replace function private.league_slots_used(p_user uuid)
returns integer
language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::int
  from public.league_members m
  join public.leagues g on g.id = m.league_id
  where m.user_id = p_user and m.left_at is null and g.archived_at is null and g.public_key is null;
$$;

-- Private, active leagues a member captains.
create or replace function private.leagues_captained(p_user uuid)
returns integer
language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::int
  from public.league_members m
  join public.leagues g on g.id = m.league_id
  where m.user_id = p_user and m.role = 'captain' and m.left_at is null
    and g.archived_at is null and g.public_key is null;
$$;
revoke all on function private.league_slots_used(uuid) from public, anon, authenticated;
revoke all on function private.leagues_captained(uuid) from public, anon, authenticated;

-- The checks shared by create_league and create_pool_league. Raises a coded error.
create or replace function private.league_assert_can_create(p_user uuid)
returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if private.league_slots_used(p_user) >= public.setting_int('league_max_memberships', 10) then
    raise exception 'limit_memberships';
  end if;
  if private.leagues_captained(p_user) >= public.setting_int('league_max_captained', 5) then
    raise exception 'limit_captained';
  end if;
  if (select count(*) from public.leagues g
      where g.owner_id = p_user and g.public_key is null and g.created_at > now() - interval '24 hours') >= 3 then
    raise exception 'limit_daily_create';
  end if;
end $$;
revoke all on function private.league_assert_can_create(uuid) from public, anon, authenticated;

-- Limits for the app, and the signed-in member's usage (null when signed out).
create or replace function public.league_limits()
returns table (
  max_memberships integer,
  max_captained integer,
  default_max_members integer,
  bonus_max_leagues integer,
  memberships_used integer,
  captained_used integer
)
language sql stable security definer set search_path = public, pg_temp as $$
  select public.setting_int('league_max_memberships', 10),
         public.setting_int('league_max_captained', 5),
         public.setting_int('league_default_max_members', 100),
         public.setting_int('league_bonus_max_leagues', 3),
         case when auth.uid() is null then null else private.league_slots_used(auth.uid()) end,
         case when auth.uid() is null then null else private.leagues_captained(auth.uid()) end;
$$;
revoke all on function public.league_limits() from public;
grant execute on function public.league_limits() to anon, authenticated, service_role;

create or replace function public.create_league(
  p_name text,
  p_season text default 'ongoing',
  p_competitions text[] default null,
  p_scoring_mode text default 'markets'
)
returns leagues
language plpgsql security definer set search_path = public as $$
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
  perform private.league_assert_can_create(me.id);
  base := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  insert into leagues(name, slug, owner_id, invite_code, season_key, competitions, scoring_mode, max_members)
    values (trim(p_name), base || '-' || substr(md5(random()::text),1,4), me.id, gen_invite_code(), p_season, v_comps, v_mode,
            least(greatest(public.setting_int('league_default_max_members', 100), 2), 2000))
    returning * into l;
  insert into league_members(league_id, user_id, role) values (l.id, me.id, 'captain');
  return l;
end $$;

create or replace function public.create_pool_league(
  p_name text,
  p_origin text,
  p_size text,
  p_competitions text[] default null
)
returns table(league_id uuid, code text)
language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  l leagues;
  base text;
  v_expected int;
  v_max int;
  v_comp text[];
begin
  select * into me from profiles where profiles.id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if me.is_ai_participant then raise exception 'AI profiles cannot create leagues'; end if;
  if not coalesce(me.is_18_attested, false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(me.responsible_play_locked, false) then raise exception 'Your account is on a break'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 3 and 30 then raise exception 'Pool name: 3 to 30 characters'; end if;
  if p_origin is null or p_origin not in ('predictor_app', 'fpl', 'bookmaker_predictor', 'whatsapp_sheet', 'other') then
    raise exception 'Choose where your pool runs now';
  end if;
  v_expected := case p_size when '2-10' then 10 when '11-30' then 30 when '31-50' then 50 when '51-100' then 100 end;
  if v_expected is null then raise exception 'Choose your pool size'; end if;
  -- Same size as any private Mini-League (Phase 1); an admin can still raise a single league's cap.
  v_max := least(greatest(public.setting_int('league_default_max_members', 100), 2), 2000);
  select array_agg(distinct c) into v_comp
    from unnest(coalesce(p_competitions, '{}'::text[])) c
    where c in ('Betway Premiership', 'Premier League', 'UEFA Champions League');
  perform private.league_assert_can_create(me.id);
  if (select count(*) from leagues g where g.owner_id = me.id and g.moved_at > now() - interval '7 days') >= 2 then
    raise exception 'You can move up to 2 pools a week';
  end if;
  base := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  insert into leagues(name, slug, owner_id, invite_code, season_key, competitions, max_members,
                      origin, expected_members, moved_at)
    values (trim(p_name), base || '-' || substr(md5(random()::text), 1, 4), me.id, gen_invite_code(), 'ongoing',
            v_comp, v_max, p_origin, v_expected, now())
    returning * into l;
  insert into league_members(league_id, user_id, role) values (l.id, me.id, 'captain');
  return query select l.id, l.invite_code;
end $$;

create or replace function public.join_league(p_code text, p_utm jsonb default null, p_ref text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare me profiles; l leagues; v_ref uuid;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if not coalesce(me.is_18_attested,false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(me.responsible_play_locked,false) then raise exception 'Your account is on a break'; end if;
  select * into l from leagues where invite_code = upper(trim(p_code)) and archived_at is null;
  if l.id is null then raise exception 'Invite not found'; end if;
  if exists (select 1 from league_members where league_id=l.id and user_id=me.id and left_at is null) then
    return l.id;
  end if;
  if (select count(*) from league_members where league_id=l.id and left_at is null) >= l.max_members then
    raise exception 'league_full';
  end if;
  -- Public leagues never use up a slot.
  if l.public_key is null then
    if private.league_slots_used(me.id) >= public.setting_int('league_max_memberships', 10) then
      raise exception 'limit_memberships';
    end if;
    if (select count(*) from league_join_events e
        where e.user_id = me.id and e.joined_at > now() - interval '24 hours') >= 20 then
      raise exception 'limit_daily_join';
    end if;
  end if;
  if p_ref is not null and length(trim(p_ref)) between 4 and 32 then
    select id into v_ref from profiles where referral_code = trim(p_ref) and id <> me.id and not is_banned;
  end if;
  insert into league_members(league_id, user_id) values (l.id, me.id)
    on conflict (league_id, user_id) do update set left_at = null, joined_at = now();
  insert into league_join_events(league_id, user_id, via, inviter_id, invite_code, utm, referrer_id)
    values (l.id, me.id, case when l.moved_at is not null then 'pool_move' else 'invite_link' end,
            l.owner_id, l.invite_code, p_utm, v_ref);
  return l.id;
end $$;

-- Admin: change the limits (audited by the switch_audit_log trigger on app_settings).
create or replace function public.admin_set_league_limits(
  p_max_memberships integer,
  p_max_captained integer,
  p_default_max_members integer,
  p_bonus_max_leagues integer
)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_max_memberships not between 1 and 50 then raise exception 'bad_memberships'; end if;
  if p_max_captained not between 1 and p_max_memberships then raise exception 'bad_captained'; end if;
  if p_default_max_members not between 2 and 2000 then raise exception 'bad_members'; end if;
  if p_bonus_max_leagues not between 1 and p_max_memberships then raise exception 'bad_bonus'; end if;
  insert into app_settings (key, value, updated_at, updated_by) values
    ('league_max_memberships', p_max_memberships::text, now(), auth.uid()),
    ('league_max_captained', p_max_captained::text, now(), auth.uid()),
    ('league_default_max_members', p_default_max_members::text, now(), auth.uid()),
    ('league_bonus_max_leagues', p_bonus_max_leagues::text, now(), auth.uid())
  on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
end $$;
revoke all on function public.admin_set_league_limits(integer, integer, integer, integer) from public, anon;
grant execute on function public.admin_set_league_limits(integer, integer, integer, integer) to authenticated, service_role;

-- Admin: set any league's member cap, 2 to 2,000 (never below its current members). Replaces the 30 fallback.
create or replace function public.admin_league_set_cap(p_league uuid, p_max integer)
returns void
language plpgsql security definer set search_path = public as $$
declare v_members int;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select count(*)::int into v_members from league_members where league_id = p_league and left_at is null;
  update leagues
     set max_members = least(greatest(coalesce(p_max, public.setting_int('league_default_max_members', 100)), v_members, 2), 2000)
   where id = p_league;
  if not found then raise exception 'not_found'; end if;
end $$;
revoke all on function public.admin_league_set_cap(uuid, int) from public, anon;
grant execute on function public.admin_league_set_cap(uuid, int) to authenticated, service_role;

-- Admin-made public leagues get a public key, so they never use up a member's slot (Festive and PSL already have one).
create or replace function public.admin_create_public_league(
  p_name text, p_season text, p_starts timestamptz, p_ends timestamptz, p_max integer default 2000
)
returns text
language plpgsql security definer set search_path = public as $$
declare me profiles; l leagues; base text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_ends is not null and p_ends <= p_starts then raise exception 'bad_dates'; end if;
  select * into me from profiles where id = auth.uid();
  base := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  insert into leagues(name, slug, owner_id, invite_code, season_key, starts_at, ends_at, max_members, public_key)
    values (trim(p_name), base || '-' || substr(md5(random()::text),1,4), me.id, gen_invite_code(), p_season, p_starts, p_ends,
            least(greatest(p_max,2),2000),
            left(trim(both '-' from base), 30) || '-' || substr(md5(random()::text), 1, 6))
    returning * into l;
  insert into league_members(league_id, user_id, role) values (l.id, me.id, 'captain');
  return l.invite_code;
end $$;

-- Existing private leagues move up to the new size (As Majita today). Bigger caps an admin set stay as they are.
update public.leagues
   set max_members = 100
 where public_key is null and archived_at is null and max_members < 100;

-- Weekly league bonus with the per-member cap. Same qualification as before (4+ ranked humans; admins count towards
-- the 4 but are never paid), same amounts (+5 ranked, +25 the week's winner, doubled 14 to 28 Dec 2026).
create or replace function public.award_league_weekly_bonuses(p_week date default null)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_week date; v_boost integer; v_cap integer; v_league record; v_row record; v_ranked integer;
  v_top_points integer; v_top_tb numeric; v_awards integer := 0;
  v_paid_active integer; v_paid_win integer;
begin
  v_week := coalesce(p_week,
    (date_trunc('week', now() at time zone 'Africa/Johannesburg') - interval '7 days')::date);
  v_boost := case when v_week between date '2026-12-14' and date '2026-12-28' then 2 else 1 end;
  v_cap := greatest(public.setting_int('league_bonus_max_leagues', 3), 1);

  create temp table if not exists league_bonus_candidates (
    league_id uuid, user_id uuid, points integer, tb numeric, is_top boolean
  ) on commit drop;
  truncate league_bonus_candidates;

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

    v_top_points := null; v_top_tb := null;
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

    insert into league_bonus_candidates (league_id, user_id, points, tb, is_top)
    select v_league.id, s.user_id, s.points, x.tb,
           v_top_points > 0 and s.points = v_top_points and x.tb = v_top_tb
    from league_scores_core(v_league.id, v_week) s
    join profiles pr on pr.id = s.user_id
    left join private.league_score_counts(v_league.id, v_week, v_week + 7) c on c.user_id = s.user_id
    cross join lateral (
      select case when v_league.scoring_mode = 'score' then coalesce(c.exact, 0)::numeric else s.accuracy end as tb
    ) x
    where s.ranked and not pr.is_ai_participant and pr.role is distinct from 'admin' and not pr.is_banned;
  end loop;

  -- Best leagues first for each member. Awards an earlier run paid for this week, in other leagues, use up the cap.
  for v_row in
    select c.*,
           row_number() over (partition by c.user_id order by c.points desc, c.tb desc, c.league_id) as rn,
           row_number() over (partition by c.user_id, c.is_top order by c.points desc, c.tb desc, c.league_id) as wn
    from league_bonus_candidates c
    order by c.user_id, rn
  loop
    select count(*) filter (where rule_code = 'league_active'),
           count(*) filter (where rule_code = 'league_week_win')
      into v_paid_active, v_paid_win
    from puntpoints_ledger
    where user_id = v_row.user_id and kind = 'award'
      and rule_code in ('league_active', 'league_week_win')
      and ref_id like '%:' || v_week::text
      and not exists (select 1 from league_bonus_candidates o
                      where o.user_id = v_row.user_id and o.league_id::text || ':' || v_week::text = ref_id);

    if v_row.rn + v_paid_active <= v_cap then
      if public.award_points(v_row.user_id, 'league_active', v_row.league_id::text || ':' || v_week::text, 5 * v_boost) > 0 then
        v_awards := v_awards + 1;
      end if;
    end if;
    if v_row.is_top and v_row.wn = 1 and v_paid_win = 0 then
      if public.award_points(v_row.user_id, 'league_week_win', v_row.league_id::text || ':' || v_week::text, 25 * v_boost) > 0 then
        v_awards := v_awards + 1;
      end if;
    end if;
  end loop;
  return v_awards;
end $$;
revoke all on function public.award_league_weekly_bonuses(date) from public, anon, authenticated;


insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-19-league-limits', now(), '/terms')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Mini-Leagues: bigger leagues for office pools (Phase 1)',
  'Join up to 10 Mini-Leagues and captain 5, private leagues of up to 100, public leagues never use a slot, invite links count towards the limit, league PuntPoints for the best 3 leagues a week and one weekly win. Limits in Admin > Growth > Leagues. Migration 20261219160000_mini_league_limits.sql; Terms 2026-12-19-league-limits. Announce Mon 5 Jan 2027.',
  'Platform', 'in_progress', 'high', 90, 1303
where not exists (select 1 from public.platform_implementation_tasks where title = 'Mini-Leagues: bigger leagues for office pools (Phase 1)');
