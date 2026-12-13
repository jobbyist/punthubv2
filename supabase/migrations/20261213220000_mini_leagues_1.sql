-- Mini-Leagues 1: private leagues of friends, human only, scored on accuracy (owner approved 13 Dec 2026).
-- Applied to production on 13 Dec 2026 with the same statements.

create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 30),
  slug text not null unique,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  invite_code text not null unique check (invite_code ~ '^[A-HJ-NP-Z2-9]{7}$'),
  season_key text not null default 'ongoing',
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  competitions text[],
  max_members int not null default 30 check (max_members between 2 and 50),
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.league_members (
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('captain','member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (league_id, user_id)
);
create index league_members_user_idx on public.league_members(user_id);

create table public.league_join_events (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  via text not null default 'invite_link',
  inviter_id uuid references public.profiles(id) on delete set null,
  invite_code text,
  utm jsonb,
  joined_at timestamptz not null default now()
);
create index league_join_events_league_idx on public.league_join_events(league_id);
create index league_join_events_user_idx on public.league_join_events(user_id);
create index league_join_events_inviter_idx on public.league_join_events(inviter_id);
create index leagues_owner_idx on public.leagues(owner_id);

-- Human only: AI participants can never be league members.
create function public.league_members_human_only() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from profiles where id = new.user_id and is_ai_participant) then
    raise exception 'AI profiles cannot join private leagues';
  end if;
  return new;
end $$;
create trigger league_members_human_only before insert on public.league_members
  for each row execute function public.league_members_human_only();

alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
alter table public.league_join_events enable row level security;

create function public.is_league_member(p_league uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from league_members
    where league_id = p_league and user_id = auth.uid() and left_at is null);
$$;

create policy leagues_member_read on public.leagues for select
  using (public.is_league_member(id));
create policy members_read on public.league_members for select
  using (public.is_league_member(league_id));
-- league_join_events has no policy on purpose: only the service role (Admin) reads it.

create function public.gen_invite_code() returns text language plpgsql set search_path = public as $$
declare chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  loop
    c := '';
    for i in 1..7 loop c := c || substr(chars, 1 + floor(random()*32)::int, 1); end loop;
    exit when not exists (select 1 from leagues where invite_code = c);
  end loop;
  return c;
end $$;

create function public.create_league(p_name text, p_season text default 'ongoing', p_competitions text[] default null)
returns public.leagues language plpgsql security definer set search_path = public as $$
declare me profiles; l leagues; base text;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if me.is_ai_participant then raise exception 'AI profiles cannot create leagues'; end if;
  if not coalesce(me.is_18_attested,false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(me.responsible_play_locked,false) then raise exception 'Your account is on a break'; end if;
  if (select count(*) from league_members m join leagues g on g.id=m.league_id
      where m.user_id = me.id and m.left_at is null and g.archived_at is null) >= 3 then
    raise exception 'You can be in up to 3 leagues';
  end if;
  base := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  insert into leagues(name, slug, owner_id, invite_code, season_key, competitions)
    values (trim(p_name), base || '-' || substr(md5(random()::text),1,4), me.id, gen_invite_code(), p_season, p_competitions)
    returning * into l;
  insert into league_members(league_id, user_id, role) values (l.id, me.id, 'captain');
  return l;
end $$;

create function public.join_league(p_code text, p_utm jsonb default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare me profiles; l leagues;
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
  insert into league_members(league_id, user_id) values (l.id, me.id)
    on conflict (league_id, user_id) do update set left_at = null, joined_at = now();
  insert into league_join_events(league_id, user_id, inviter_id, invite_code, utm)
    values (l.id, me.id, l.owner_id, l.invite_code, p_utm);
  return l.id;
end $$;

create function public.leave_league(p_league uuid) returns void
language sql security definer set search_path = public as $$
  update league_members set left_at = now()
  where league_id = p_league and user_id = auth.uid() and role <> 'captain' and left_at is null;
$$;

-- Public landing data only: league name, captain username, member count.
create function public.league_preview(p_code text)
returns table(name text, captain text, members int) language sql stable security definer set search_path = public as $$
  select l.name, p.username::text,
    (select count(*)::int from league_members m where m.league_id=l.id and m.left_at is null)
  from leagues l join profiles p on p.id = l.owner_id
  where l.invite_code = upper(trim(p_code)) and l.archived_at is null;
$$;

create function public.regenerate_invite(p_league uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c text := gen_invite_code();
begin
  update leagues set invite_code = c where id = p_league and owner_id = auth.uid();
  if not found then raise exception 'Only the captain can do that'; end if;
  return c;
end $$;

-- Standings: 3 points per correct pick, +1 upset bonus at reference odds of 2.50 or more.
-- Only picks made before kick-off, inside the league's dates and competitions, count. Members only.
create function public.league_standings(p_league uuid, p_week date default null)
returns table(user_id uuid, username text, avatar_url text, picks_settled int, correct int, points int, accuracy numeric, ranked boolean)
language sql stable security definer set search_path = public as $$
  with l as (select * from leagues where id = p_league and public.is_league_member(p_league)),
  base as (
    select m.user_id,
      count(*) filter (where r.result in ('won','lost'))::int as picks_settled,
      count(*) filter (where r.result = 'won')::int as correct,
      (count(*) filter (where r.result = 'won')*3
       + count(*) filter (where r.result = 'won' and p.reference_odds >= 2.50))::int as points
    from l
    join league_members m on m.league_id = l.id and m.left_at is null
    left join predictions p on p.user_id = m.user_id and p.created_at >= l.starts_at
      and (l.ends_at is null or p.created_at <= l.ends_at)
      and (p_week is null or (p.created_at at time zone 'Africa/Johannesburg')::date >= p_week
           and (p.created_at at time zone 'Africa/Johannesburg')::date < p_week + 7)
    left join fixtures f on f.id = p.fixture_id and p.created_at < f.kickoff_at
      and (l.competitions is null or f.competition = any(l.competitions))
    left join prediction_results r on r.prediction_id = p.id and f.id is not null
    group by m.user_id
  )
  select b.user_id, pr.username::text, pr.avatar_url, b.picks_settled, b.correct, b.points,
    case when b.picks_settled > 0 then round(100.0*b.correct/b.picks_settled,1) else 0 end,
    b.picks_settled >= 3
  from base b join profiles pr on pr.id = b.user_id
  order by (b.picks_settled >= 3) desc, b.points desc,
    case when b.picks_settled > 0 then b.correct::numeric/b.picks_settled else 0 end desc;
$$;

revoke all on function public.create_league(text,text,text[]), public.join_league(text,jsonb), public.leave_league(uuid), public.regenerate_invite(uuid), public.league_standings(uuid,date), public.is_league_member(uuid), public.gen_invite_code(), public.league_members_human_only() from public, anon;
grant execute on function public.create_league(text,text,text[]), public.join_league(text,jsonb), public.leave_league(uuid), public.regenerate_invite(uuid), public.league_standings(uuid,date), public.is_league_member(uuid) to authenticated;
grant execute on function public.league_preview(text) to anon, authenticated;
