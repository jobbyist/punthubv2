-- Session 3 (owner approved 19 Dec 2026): community badges on every member profile.
-- Awarded automatically each week to the top 3 in public leagues (league points) and the top 3 by pick accuracy
-- (human and AI profiles ranked separately). Private Mini-League results never earn a badge.
-- Named community_badges / member_badges because team_badges already holds club crests.

create table if not exists public.community_badges (
  key text primary key check (key ~ '^[a-z0-9_]{3,40}$'),
  name text not null,
  description text not null,
  tier text not null check (tier in ('gold', 'silver', 'bronze', 'special')),
  kind text not null check (kind in ('league', 'accuracy', 'milestone', 'manual')),
  icon text not null,
  sort integer not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.member_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_key text not null references public.community_badges(key),
  period_key text not null,
  rank integer,
  league_id uuid references public.leagues(id) on delete set null,
  source text not null default 'auto' check (source in ('auto', 'admin')),
  detail jsonb not null default '{}'::jsonb,
  awarded_by uuid references public.profiles(id) on delete set null,
  awarded_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles(id) on delete set null,
  revoke_reason text,
  unique (user_id, badge_key, period_key)
);
create index if not exists member_badges_user_idx on public.member_badges(user_id) where revoked_at is null;

alter table public.community_badges enable row level security;
alter table public.member_badges enable row level security;
-- Admin reads only. Members and visitors read through profile_badges(), which hides banned members and off badges.
drop policy if exists community_badges_admin on public.community_badges;
create policy community_badges_admin on public.community_badges for select to authenticated using (public.is_admin());
drop policy if exists member_badges_admin on public.member_badges;
create policy member_badges_admin on public.member_badges for select to authenticated using (public.is_admin());
revoke all on public.community_badges, public.member_badges from anon, authenticated;
grant select on public.community_badges, public.member_badges to authenticated;
grant all on public.community_badges, public.member_badges to service_role;

insert into public.community_badges (key, name, description, tier, kind, icon, sort) values
  ('league_champion',   'League Champion',    '1st place in a public league for a week.',                     'gold',    'league',    'crown',  10),
  ('league_runner_up',  'League Runner-up',   '2nd place in a public league for a week.',                     'silver',  'league',    'medal',  20),
  ('league_podium',     'League Podium',      '3rd place in a public league for a week.',                     'bronze',  'league',    'medal',  30),
  ('accuracy_ace',      'Accuracy Ace',       'Best pick accuracy of the week (10 or more settled picks).',   'gold',    'accuracy',  'target', 40),
  ('accuracy_sharp',    'Sharp Eye',          '2nd best pick accuracy of the week.',                          'silver',  'accuracy',  'target', 50),
  ('accuracy_steady',   'Steady Hand',        '3rd best pick accuracy of the week.',                          'bronze',  'accuracy',  'target', 60),
  ('first_podium',      'Podium Debut',       'Your first top 3 finish in a public league or on accuracy.',   'special', 'milestone', 'flag',   70),
  ('podium_regular',    'Podium Regular',     'Top 3 finishes in three different weeks.',                     'special', 'milestone', 'flame',  80),
  ('community_star',    'Community Star',     'Given by the Puntr team for helping the community.',           'special', 'manual',    'star',   90)
on conflict (key) do nothing;

-- Candidates for a finished week (Monday to Sunday, SAST). Nothing is written here.
create or replace function public.community_badge_candidates(p_week date)
returns table(user_id uuid, username text, is_ai boolean, badge_key text, rank integer, league_id uuid, detail jsonb)
language sql stable security definer set search_path = public, pg_temp as $$
  with lg as (
    select l.id, l.name from public.leagues l where l.public_key is not null and l.archived_at is null
  ),
  lr as (
    select lg.id as league_id, lg.name as league_name, s.user_id, s.points, s.accuracy, s.picks_settled,
           row_number() over (partition by lg.id order by s.points desc, s.accuracy desc, s.picks_settled desc, s.username asc)::integer as rk
    from lg, lateral public.league_scores_range(lg.id, p_week, p_week + 7) s
    where s.ranked and s.points > 0
  ),
  league_awards as (
    select p.id as user_id, p.username::text, coalesce(p.is_ai_participant, false) as is_ai,
           case lr.rk when 1 then 'league_champion' when 2 then 'league_runner_up' else 'league_podium' end as badge_key,
           lr.rk as rank, lr.league_id,
           jsonb_build_object('league', lr.league_name, 'points', lr.points, 'accuracy', lr.accuracy, 'picks_settled', lr.picks_settled) as detail
    from lr join public.profiles p on p.id = lr.user_id
    where lr.rk <= 3 and not p.is_banned and not coalesce(p.is_ai_participant, false)
  ),
  ar as (
    select w.user_id, w.picks_settled, w.wins, w.units,
           coalesce(p.is_ai_participant, false) as is_ai, p.username::text as username,
           row_number() over (partition by coalesce(p.is_ai_participant, false)
                              order by w.wins::numeric / w.picks_settled desc, w.picks_settled desc, w.units desc, w.last_pick_at asc)::integer as rk
    from public.weekly_leaderboard w
    join public.profiles p on p.id = w.user_id
    where w.week_start = p_week and w.eligible and w.picks_settled > 0 and not p.is_banned
  ),
  accuracy_awards as (
    select ar.user_id, ar.username, ar.is_ai,
           case ar.rk when 1 then 'accuracy_ace' when 2 then 'accuracy_sharp' else 'accuracy_steady' end as badge_key,
           ar.rk as rank, null::uuid as league_id,
           jsonb_build_object('accuracy', round(100.0 * ar.wins / ar.picks_settled, 1), 'picks_settled', ar.picks_settled, 'wins', ar.wins) as detail
    from ar where ar.rk <= 3
  )
  select * from league_awards union all select * from accuracy_awards;
$$;
revoke all on function public.community_badge_candidates(date) from public, anon, authenticated;
grant execute on function public.community_badge_candidates(date) to service_role;

-- One grant: idempotent, and a human gets one in-app notification (AI profiles get none).
create or replace function public.grant_member_badge(
  p_user uuid, p_key text, p_period text, p_rank integer, p_league uuid, p_source text, p_detail jsonb, p_by uuid
) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
  v_badge public.community_badges;
  v_prof public.profiles;
begin
  select * into v_badge from public.community_badges where key = p_key and active;
  if not found then return false; end if;
  select * into v_prof from public.profiles where id = p_user and not is_banned;
  if not found then return false; end if;
  insert into public.member_badges (user_id, badge_key, period_key, rank, league_id, source, detail, awarded_by)
  values (p_user, p_key, p_period, p_rank, p_league, p_source, coalesce(p_detail, '{}'::jsonb), p_by)
  on conflict (user_id, badge_key, period_key) do nothing
  returning id into v_id;
  if v_id is null then return false; end if;
  if not coalesce(v_prof.is_ai_participant, false) then
    insert into public.notifications (title, message, category, target_url, recipient_id, audience, visibility)
    values ('You earned a badge: ' || v_badge.name, v_badge.description, 'Account', '/u/' || v_prof.username, p_user, 'all', 'members');
  end if;
  return true;
end $$;
revoke all on function public.grant_member_badge(uuid, text, text, integer, uuid, text, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.grant_member_badge(uuid, text, text, integer, uuid, text, jsonb, uuid) to service_role;

-- Weekly job: Tuesday after the weekly bonuses. Only finished weeks, from launch week (30 Nov 2026).
create or replace function public.award_community_badges(p_week date default null)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_week date;
  v_new integer := 0;
  r record;
begin
  v_week := coalesce(p_week, (date_trunc('week', now() at time zone 'Africa/Johannesburg') - interval '7 days')::date);
  if v_week < date '2026-11-30' then return 0; end if;
  if (now() at time zone 'Africa/Johannesburg')::date < v_week + 7 then return 0; end if;

  for r in select * from public.community_badge_candidates(v_week) loop
    if public.grant_member_badge(r.user_id, r.badge_key, v_week::text, r.rank, r.league_id, 'auto', r.detail, null) then
      v_new := v_new + 1;
    end if;
  end loop;

  -- Milestones from the podium badges a member holds.
  for r in
    select mb.user_id from public.member_badges mb join public.community_badges b on b.key = mb.badge_key
    where mb.revoked_at is null and b.kind in ('league', 'accuracy') group by mb.user_id
  loop
    if public.grant_member_badge(r.user_id, 'first_podium', 'lifetime', null, null, 'auto', '{}'::jsonb, null) then
      v_new := v_new + 1;
    end if;
  end loop;
  for r in
    select mb.user_id from public.member_badges mb join public.community_badges b on b.key = mb.badge_key
    where mb.revoked_at is null and b.kind in ('league', 'accuracy') group by mb.user_id
    having count(distinct mb.period_key) >= 3
  loop
    if public.grant_member_badge(r.user_id, 'podium_regular', 'lifetime', null, null, 'auto', '{}'::jsonb, null) then
      v_new := v_new + 1;
    end if;
  end loop;
  return v_new;
end $$;
revoke all on function public.award_community_badges(date) from public, anon, authenticated;
grant execute on function public.award_community_badges(date) to service_role;

-- Public read for the profile page: only active badges of members who are not banned.
create or replace function public.profile_badges(p_username text)
returns table(badge_key text, tier text, icon text, times integer, best_rank integer, last_awarded_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select b.key, b.tier, b.icon, count(*)::integer, min(mb.rank), max(mb.awarded_at)
  from public.profiles p
  join public.member_badges mb on mb.user_id = p.id and mb.revoked_at is null
  join public.community_badges b on b.key = mb.badge_key and b.active
  where lower(p.username) = lower(trim(p_username)) and not p.is_banned
  group by b.key, b.tier, b.icon, b.sort
  order by b.sort;
$$;
revoke all on function public.profile_badges(text) from public;
grant execute on function public.profile_badges(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin (Users tab): preview a week, run it, grant or revoke by hand, switch a badge off.
-- ---------------------------------------------------------------------------
create or replace function public.admin_badge_overview()
returns table(key text, name text, description text, tier text, kind text, icon text, sort integer, active boolean, awarded integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select b.key, b.name, b.description, b.tier, b.kind, b.icon, b.sort, b.active,
           (select count(*)::integer from public.member_badges mb where mb.badge_key = b.key and mb.revoked_at is null)
    from public.community_badges b order by b.sort;
end $$;

create or replace function public.admin_badge_preview(p_week date)
returns table(username text, is_ai boolean, badge_key text, rank integer, already boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select c.username, c.is_ai, c.badge_key, c.rank,
           exists (select 1 from public.member_badges mb where mb.user_id = c.user_id and mb.badge_key = c.badge_key and mb.period_key = p_week::text)
    from public.community_badge_candidates(p_week) c
    order by c.badge_key, c.rank, c.username;
end $$;

create or replace function public.admin_run_badge_awards(p_week date)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_n integer;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  v_n := public.award_community_badges(p_week);
  insert into public.admin_audit_log (actor_id, action, detail)
  values (auth.uid(), 'badge_awards_run', jsonb_build_object('week', p_week, 'new_awards', v_n));
  return v_n;
end $$;

create or replace function public.admin_member_badges(p_username text)
returns table(id uuid, badge_key text, period_key text, rank integer, source text, awarded_at timestamptz, revoked_at timestamptz, revoke_reason text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select mb.id, mb.badge_key, mb.period_key, mb.rank, mb.source, mb.awarded_at, mb.revoked_at, mb.revoke_reason
    from public.member_badges mb join public.profiles p on p.id = mb.user_id
    where lower(p.username) = lower(trim(p_username))
    order by mb.awarded_at desc;
end $$;

create or replace function public.admin_grant_member_badge(p_username text, p_key text, p_reason text)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid; v_ok boolean;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_reason is null or btrim(p_reason) = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
  select id into v_user from public.profiles where lower(username) = lower(trim(p_username));
  if v_user is null then raise exception 'member_not_found' using errcode = 'P0001'; end if;
  v_ok := public.grant_member_badge(v_user, p_key, 'admin-' || to_char(now(), 'YYYYMMDDHH24MISS'), null, null, 'admin',
                                    jsonb_build_object('reason', btrim(p_reason)), auth.uid());
  insert into public.admin_audit_log (actor_id, action, detail)
  values (auth.uid(), 'badge_granted', jsonb_build_object('user_id', v_user, 'badge', p_key, 'reason', btrim(p_reason), 'granted', v_ok));
  return v_ok;
end $$;

create or replace function public.admin_revoke_member_badge(p_id uuid, p_reason text)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.member_badges;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_reason is null or btrim(p_reason) = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
  update public.member_badges set revoked_at = now(), revoked_by = auth.uid(), revoke_reason = btrim(p_reason)
   where id = p_id and revoked_at is null returning * into v_row;
  if v_row.id is null then return false; end if;
  insert into public.admin_audit_log (actor_id, action, detail)
  values (auth.uid(), 'badge_revoked', jsonb_build_object('member_badge_id', p_id, 'user_id', v_row.user_id, 'badge', v_row.badge_key, 'reason', btrim(p_reason)));
  return true;
end $$;

create or replace function public.admin_set_badge_active(p_key text, p_active boolean)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.community_badges set active = p_active, updated_at = now() where key = p_key;
  insert into public.admin_audit_log (actor_id, action, detail)
  values (auth.uid(), 'badge_switched', jsonb_build_object('badge', p_key, 'active', p_active));
  return found;
end $$;

revoke all on function public.admin_badge_overview(), public.admin_badge_preview(date), public.admin_run_badge_awards(date),
  public.admin_member_badges(text), public.admin_grant_member_badge(text, text, text),
  public.admin_revoke_member_badge(uuid, text), public.admin_set_badge_active(text, boolean) from public, anon;
grant execute on function public.admin_badge_overview(), public.admin_badge_preview(date), public.admin_run_badge_awards(date),
  public.admin_member_badges(text), public.admin_grant_member_badge(text, text, text),
  public.admin_revoke_member_badge(uuid, text), public.admin_set_badge_active(text, boolean) to authenticated, service_role;

-- Tuesday 06:30 SAST (04:30 UTC), after the weekly bonuses.
select cron.unschedule('community-badges') where exists (select 1 from cron.job where jobname = 'community-badges');
select cron.schedule('community-badges', '30 4 * * 2', $cron$select public.award_community_badges();$cron$);

-- Privacy: badges are shown on the public profile.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-20-community-badges', now(), '/privacy')
on conflict (kind, version) do nothing;
