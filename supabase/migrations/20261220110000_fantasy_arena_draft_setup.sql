-- Fantasy Arena 3.0 — Draft setup foundation.
-- Uses the existing Puntr Mini-League as the league identity and membership source.
-- Draft activation/picks remain gated until a sport's player data and scoring are verified.

create table if not exists public.fantasy_drafts (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null unique references public.leagues(id) on delete cascade,
  sport text not null check (sport in ('soccer', 'rugby', 'basketball')),
  format text not null check (format in ('snake', 'salary_cap')),
  status text not null default 'setup'
    check (status in ('setup', 'scheduled', 'live', 'completed', 'cancelled')),
  pick_seconds smallint not null default 90 check (pick_seconds between 30 and 180),
  scheduled_at timestamptz,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fantasy_drafts_snake_schedule check (format <> 'snake' or scheduled_at is not null)
);

create table if not exists public.fantasy_draft_members (
  draft_id uuid not null references public.fantasy_drafts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  draft_position smallint not null check (draft_position between 1 and 20),
  autopick_enabled boolean not null default true,
  pick_queue text[] not null default '{}'::text[],
  updated_at timestamptz not null default now(),
  primary key (draft_id, user_id),
  unique (draft_id, draft_position)
);

create index if not exists fantasy_draft_members_user_idx
  on public.fantasy_draft_members(user_id, draft_id);

alter table public.fantasy_drafts enable row level security;
alter table public.fantasy_draft_members enable row level security;

drop policy if exists fantasy_drafts_member_read on public.fantasy_drafts;
create policy fantasy_drafts_member_read on public.fantasy_drafts
  for select to authenticated using (public.is_league_member(league_id));

drop policy if exists fantasy_draft_members_member_read on public.fantasy_draft_members;
create policy fantasy_draft_members_member_read on public.fantasy_draft_members
  for select to authenticated using (
    exists (
      select 1 from public.fantasy_drafts d
      where d.id = fantasy_draft_members.draft_id
        and public.is_league_member(d.league_id)
    )
  );

-- Writes go through the checked RPCs below; never allow clients to bypass commissioner/member checks.
revoke all on public.fantasy_drafts, public.fantasy_draft_members from anon, authenticated;

create or replace function public.get_fantasy_draft_room(p_league uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_draft public.fantasy_drafts;
  v_members jsonb;
begin
  if auth.uid() is null or not public.is_league_member(p_league) then
    raise exception 'Join this Mini-League to view its draft room';
  end if;

  select * into v_draft
    from public.fantasy_drafts
   where league_id = p_league;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'user_id', member.user_id,
        'username', member.username,
        'display_name', member.display_name,
        'avatar_url', member.avatar_url,
        'draft_position', member.draft_position,
        'autopick_enabled', member.autopick_enabled,
        'queue_count', member.queue_count,
        'pick_queue', case when member.user_id = auth.uid() then member.pick_queue else '{}'::text[] end
      ) order by member.draft_position
    ),
    '[]'::jsonb
  )
  into v_members
  from (
    select
      p.id as user_id,
      p.username::text as username,
      p.display_name,
      p.avatar_url,
      coalesce(fm.draft_position, row_number() over (order by lm.joined_at, p.id)::smallint) as draft_position,
      coalesce(fm.autopick_enabled, true) as autopick_enabled,
      coalesce(cardinality(fm.pick_queue), 0) as queue_count,
      coalesce(fm.pick_queue, '{}'::text[]) as pick_queue
    from public.league_members lm
    join public.profiles p on p.id = lm.user_id
    left join public.fantasy_draft_members fm
      on fm.user_id = lm.user_id and fm.draft_id = v_draft.id
    where lm.league_id = p_league and lm.left_at is null
  ) member;

  return jsonb_build_object(
    'draft', case when v_draft.id is null then 'null'::jsonb else to_jsonb(v_draft) end,
    'members', v_members
  );
end;
$$;

create or replace function public.save_fantasy_draft_setup(
  p_league uuid,
  p_sport text,
  p_format text,
  p_pick_seconds smallint,
  p_scheduled_at timestamptz,
  p_order uuid[]
)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles;
  v_league public.leagues;
  v_draft uuid;
  v_member_count integer;
  v_unique_count integer;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;

  select * into v_profile from public.profiles where id = auth.uid();
  if v_profile.id is null or not coalesce(v_profile.is_18_attested, false) then
    raise exception 'Confirm you are 18+ first';
  end if;
  if coalesce(v_profile.is_ai_participant, false) then
    raise exception 'AI profiles cannot configure drafts';
  end if;
  if coalesce(v_profile.responsible_play_locked, false) then
    raise exception 'Your account is on a break';
  end if;

  select * into v_league
    from public.leagues
   where id = p_league and owner_id = auth.uid() and archived_at is null;
  if v_league.id is null then raise exception 'Only the Mini-League captain can configure this draft'; end if;

  if p_sport not in ('soccer', 'rugby', 'basketball') then raise exception 'Choose a supported sport'; end if;
  if p_format not in ('snake', 'salary_cap') then raise exception 'Choose a supported draft format'; end if;
  if p_pick_seconds not between 30 and 180 then raise exception 'Pick time must be between 30 and 180 seconds'; end if;
  if p_format = 'snake' and p_scheduled_at is null then raise exception 'Choose a draft date and time'; end if;
  if p_scheduled_at is not null and p_scheduled_at < now() + interval '5 minutes' then
    raise exception 'Choose a draft time at least five minutes from now';
  end if;

  select count(*)::integer into v_member_count
    from public.league_members
   where league_id = p_league and left_at is null;
  if v_member_count < 4 or v_member_count > 20 then
    raise exception 'Fantasy drafts require 4 to 20 active Mini-League members';
  end if;

  if coalesce(cardinality(p_order), 0) <> v_member_count then
    raise exception 'Draft order must include every active Mini-League member';
  end if;
  select count(distinct ordered.user_id)::integer into v_unique_count
    from unnest(p_order) as ordered(user_id);
  if v_unique_count <> v_member_count then
    raise exception 'Draft order cannot contain duplicate members';
  end if;
  if exists (
    select 1 from unnest(p_order) as ordered(user_id)
    where not exists (
      select 1 from public.league_members lm
      where lm.league_id = p_league and lm.user_id = ordered.user_id and lm.left_at is null
    )
  ) then
    raise exception 'Draft order contains someone who is not an active league member';
  end if;

  insert into public.fantasy_drafts (
    league_id, sport, format, status, pick_seconds, scheduled_at, created_by, updated_at
  )
  values (p_league, p_sport, p_format, 'setup', p_pick_seconds, p_scheduled_at, auth.uid(), now())
  on conflict (league_id) do update set
    sport = excluded.sport,
    format = excluded.format,
    pick_seconds = excluded.pick_seconds,
    scheduled_at = excluded.scheduled_at,
    updated_at = now()
  where public.fantasy_drafts.status = 'setup'
  returning id into v_draft;

  if v_draft is null then raise exception 'Draft setup is locked'; end if;

  delete from public.fantasy_draft_members where draft_id = v_draft;
  insert into public.fantasy_draft_members (draft_id, user_id, draft_position)
    select v_draft, ordered.user_id, ordered.ordinality::smallint
      from unnest(p_order) with ordinality as ordered(user_id, ordinality);

  return v_draft;
end;
$$;

create or replace function public.set_fantasy_draft_preferences(
  p_draft uuid,
  p_autopick boolean,
  p_queue text[] default '{}'::text[]
)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_league uuid;
  v_count integer;
  v_unique integer;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;

  select league_id into v_league from public.fantasy_drafts
   where id = p_draft and status = 'setup';
  if v_league is null then raise exception 'Draft preferences are locked'; end if;
  if not public.is_league_member(v_league) then raise exception 'Join this Mini-League first'; end if;

  if coalesce(cardinality(p_queue), 0) > 50 then raise exception 'Pick queue cannot exceed 50 players'; end if;
  if exists (select 1 from unnest(coalesce(p_queue, '{}'::text[])) as item(value)
             where length(trim(item.value)) = 0 or length(trim(item.value)) > 128) then
    raise exception 'Invalid player in pick queue';
  end if;
  select count(distinct item.value)::integer into v_unique from unnest(coalesce(p_queue, '{}'::text[])) as item(value);
  select coalesce(cardinality(p_queue), 0) into v_count;
  if v_unique <> v_count then raise exception 'Pick queue cannot contain duplicates'; end if;

  update public.fantasy_draft_members
     set autopick_enabled = coalesce(p_autopick, true),
         pick_queue = coalesce(p_queue, '{}'::text[]),
         updated_at = now()
   where draft_id = p_draft and user_id = auth.uid();

  if not found then raise exception 'You are not a participant in this draft'; end if;
end;
$$;

revoke all on function public.get_fantasy_draft_room(uuid) from public, anon;
revoke all on function public.save_fantasy_draft_setup(uuid, text, text, smallint, timestamptz, uuid[]) from public, anon;
revoke all on function public.set_fantasy_draft_preferences(uuid, boolean, text[]) from public, anon;
grant execute on function public.get_fantasy_draft_room(uuid) to authenticated;
grant execute on function public.save_fantasy_draft_setup(uuid, text, text, smallint, timestamptz, uuid[]) to authenticated;
grant execute on function public.set_fantasy_draft_preferences(uuid, boolean, text[]) to authenticated;

comment on table public.fantasy_drafts is
  'Fantasy Arena draft setup for an existing Puntr Mini-League. Live drafting remains gated until player data and scoring are verified.';
comment on table public.fantasy_draft_members is
  'Draft order and member preferences. Player queues are stored privately and exposed only to their owner.';
