-- Bring your pool over (Comparisons recommendation 4; owner approved the plan and its four decisions, 19 Dec 2026).
-- A captain turns a pool that runs elsewhere (another predictor app, a fantasy league, a bookmaker predictor, a
-- WhatsApp group or spreadsheet) into a Mini-League in one tap. Nothing is imported from another platform: the
-- league only records a label for where the pool ran, the size the captain expects and when it moved.
-- Decisions: moved pools of 31 to 100 people start with up to 50 members; an admin raises the cap for 51 to 100.

alter table public.leagues
  add column if not exists origin text not null default 'puntr',
  add column if not exists expected_members int,
  add column if not exists moved_at timestamptz;

alter table public.leagues drop constraint if exists leagues_origin_check;
alter table public.leagues add constraint leagues_origin_check
  check (origin in ('puntr', 'predictor_app', 'fpl', 'bookmaker_predictor', 'whatsapp_sheet', 'other'));
alter table public.leagues drop constraint if exists leagues_expected_members_check;
alter table public.leagues add constraint leagues_expected_members_check
  check (expected_members is null or expected_members between 2 and 100);

create index if not exists leagues_moved_idx on public.leagues(owner_id, moved_at) where moved_at is not null;

-- Creates a moved pool: same eligibility as create_league, plus a size band and a weekly limit of 2 moves.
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
  v_max := case when v_expected <= 30 then 30 else 50 end;
  select array_agg(distinct c) into v_comp
    from unnest(coalesce(p_competitions, '{}'::text[])) c
    where c in ('Betway Premiership', 'Premier League', 'UEFA Champions League');
  if (select count(*) from league_members m join leagues g on g.id = m.league_id
      where m.user_id = me.id and m.left_at is null and g.archived_at is null and g.public_key is null) >= 3 then
    raise exception 'You can be in up to 3 leagues';
  end if;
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

revoke all on function public.create_pool_league(text, text, text, text[]) from public, anon;
grant execute on function public.create_pool_league(text, text, text, text[]) to authenticated;

-- The invite page says a pool has moved and how many of the expected members have joined.
drop function if exists public.league_preview(text);
create function public.league_preview(p_code text)
returns table(name text, captain text, members integer, origin text, expected integer, moved boolean)
language sql stable security definer set search_path = public as $$
  select l.name, p.username::text,
    (select count(*)::int from league_members m where m.league_id = l.id and m.left_at is null),
    l.origin, l.expected_members, l.moved_at is not null
  from leagues l join profiles p on p.id = l.owner_id
  where l.invite_code = upper(trim(p_code)) and l.archived_at is null;
$$;
grant execute on function public.league_preview(text) to anon, authenticated;

-- Joins to a moved pool are counted apart from ordinary invites. Otherwise unchanged from 20261219123000.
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
    raise exception 'This league is full';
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

-- Captain's view of a moved pool: how many of the expected members are in, and how many joined in 48 hours.
create or replace function public.league_captain_progress(p_league uuid)
returns table(joined integer, expected integer, joined_48h integer, moved_at timestamptz, origin text)
language sql stable security definer set search_path = public as $$
  select
    (select count(*)::int from league_members m where m.league_id = l.id and m.left_at is null),
    l.expected_members,
    (select count(*)::int from league_members m
      where m.league_id = l.id and m.left_at is null and m.role <> 'captain' and m.joined_at > now() - interval '48 hours'),
    l.moved_at,
    l.origin
  from leagues l
  where l.id = p_league and l.owner_id = auth.uid() and l.archived_at is null;
$$;
revoke all on function public.league_captain_progress(uuid) from public, anon;
grant execute on function public.league_captain_progress(uuid) to authenticated;

-- Admin: show where a pool came from and its cap, and let an admin raise the cap (51 to 100 person pools).
drop function if exists public.admin_leagues_list();
create function public.admin_leagues_list()
returns table(id uuid, name text, invite_code text, season_key text, captain text, members integer,
              created_at timestamptz, archived_at timestamptz, ranked_last_week integer,
              origin text, expected_members integer, max_members integer, moved_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select l.id, l.name, l.invite_code, l.season_key, pr.username::text,
    (select count(*)::int from league_members m where m.league_id = l.id and m.left_at is null),
    l.created_at, l.archived_at,
    (select b.ranked_members from league_bonus_runs b where b.league_id = l.id order by b.week_start desc limit 1),
    l.origin, l.expected_members, l.max_members, l.moved_at
  from leagues l left join profiles pr on pr.id = l.owner_id
  order by l.created_at desc limit 300;
end $$;
revoke all on function public.admin_leagues_list() from public, anon;
grant execute on function public.admin_leagues_list() to authenticated, service_role;

create or replace function public.admin_league_set_cap(p_league uuid, p_max int)
returns void
language plpgsql security definer set search_path = public as $$
declare v_members int;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select count(*)::int into v_members from league_members where league_id = p_league and left_at is null;
  update leagues set max_members = least(greatest(coalesce(p_max, 30), v_members, 2), 2000) where id = p_league;
  if not found then raise exception 'not_found'; end if;
end $$;
revoke all on function public.admin_league_set_cap(uuid, int) from public, anon;
grant execute on function public.admin_league_set_cap(uuid, int) to authenticated, service_role;

-- Terms and Privacy describe moved pools (see docs/legal-changelog.md, 19 Dec 2026).
insert into public.notice_versions (kind, version, effective_at, url)
values ('terms', '2026-12-19-pool-move', now(), '/terms'),
       ('privacy', '2026-12-19-pool-move', now(), '/privacy')
on conflict (kind, version) do nothing;
