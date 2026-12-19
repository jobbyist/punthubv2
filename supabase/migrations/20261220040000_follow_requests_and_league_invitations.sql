-- Session 5 (owner approved 19 Dec 2026): opt-in follow requests (accept or decline, Instagram/Facebook style) and
-- captain invitations to followed human members, answered from an Invitations tab on the Mini-Leagues page.
-- Following still sends no alerts; only a request to a member who asked to approve followers, and the answer, notify.

-- ------------------------------------------------------------------------------------------------ follow requests
alter table public.member_follows
  add column if not exists status text not null default 'active' check (status in ('active', 'pending'));
create index if not exists member_follows_pending_idx on public.member_follows (followee_id) where status = 'pending';

create table if not exists public.member_follow_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  require_approval boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.member_follow_settings enable row level security;
revoke all on public.member_follow_settings from anon, authenticated;
grant select, insert, update on public.member_follow_settings to authenticated;
grant all on public.member_follow_settings to service_role;

drop policy if exists member_follow_settings_own on public.member_follow_settings;
create policy member_follow_settings_own on public.member_follow_settings
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and not exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.is_ai_participant, false))
  );

-- Does this member approve followers first? Public: the Follow button needs it to say "Request to follow".
create or replace function public.follow_requires_approval(p_user uuid)
returns boolean
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select coalesce((select s.require_approval from public.member_follow_settings s
                     join public.profiles p on p.id = s.user_id
                    where s.user_id = p_user and coalesce(p.is_ai_participant, false) = false), false);
$$;
revoke all on function public.follow_requires_approval(uuid) from public;
grant execute on function public.follow_requires_approval(uuid) to anon, authenticated;

-- The database decides the status, never the client: a follow of a member who approves followers is pending.
create or replace function private.member_follows_set_status()
returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare v_name text;
begin
  new.status := case when public.follow_requires_approval(new.followee_id) then 'pending' else 'active' end;
  if new.status = 'pending' then
    select username into v_name from public.profiles where id = new.follower_id;
    insert into public.notifications (title, message, category, target_url, recipient_id, audience, visibility)
    values (coalesce(v_name, 'A member') || ' wants to follow you',
            'Accept or decline in Invitations on the Mini-Leagues page.', 'Account', '/leagues#invitations',
            new.followee_id, 'all', 'members');
  end if;
  return new;
end $$;
drop trigger if exists member_follows_set_status on public.member_follows;
create trigger member_follows_set_status before insert on public.member_follows
  for each row execute function private.member_follows_set_status();

create or replace function private.member_follows_accepted()
returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare v_name text;
begin
  if old.status = 'pending' and new.status = 'active' then
    select username into v_name from public.profiles where id = new.followee_id;
    insert into public.notifications (title, message, category, target_url, recipient_id, audience, visibility)
    values (coalesce(v_name, 'A member') || ' accepted your follow request',
            'Their public picks now show in your Following feed.', 'Account', '/u/' || coalesce(v_name, ''),
            new.follower_id, 'all', 'members');
  end if;
  return new;
end $$;
drop trigger if exists member_follows_accepted on public.member_follows;
create trigger member_follows_accepted after update of status on public.member_follows
  for each row execute function private.member_follows_accepted();

-- A followee may accept (pending to active) or decline (delete) a request; nothing else.
drop policy if exists member_follows_read_own on public.member_follows;
create policy member_follows_read_own on public.member_follows
  for select to authenticated
  using (follower_id = auth.uid() or (followee_id = auth.uid() and status = 'pending'));

drop policy if exists member_follows_accept on public.member_follows;
create policy member_follows_accept on public.member_follows
  for update to authenticated
  using (followee_id = auth.uid() and status = 'pending')
  with check (followee_id = auth.uid() and status = 'active');
revoke update on public.member_follows from authenticated;
grant update (status) on public.member_follows to authenticated;

drop policy if exists member_follows_delete_own on public.member_follows;
create policy member_follows_delete_own on public.member_follows
  for delete to authenticated
  using (follower_id = auth.uid() or (followee_id = auth.uid() and status = 'pending'));

-- Public counts include accepted follows only.
create or replace function public.member_follow_counts(p_user_id uuid)
returns table (followers bigint, following bigint)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select
    (select count(*) from public.member_follows f join public.profiles p on p.id = f.follower_id
      where f.followee_id = p_user_id and f.status = 'active' and p.is_banned = false),
    (select count(*) from public.member_follows f join public.profiles p on p.id = f.followee_id
      where f.follower_id = p_user_id and f.status = 'active' and p.is_banned = false);
$$;

-- Requests waiting for the signed-in member.
create or replace function public.my_follow_requests()
returns table (follower_id uuid, username text, avatar_url text, requested_at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select f.follower_id, p.username, p.avatar_url, f.created_at
    from public.member_follows f join public.profiles p on p.id = f.follower_id
   where f.followee_id = auth.uid() and f.status = 'pending' and p.is_banned = false
   order by f.created_at desc
   limit 100;
$$;
revoke all on function public.my_follow_requests() from public, anon;
grant execute on function public.my_follow_requests() to authenticated;

-- ------------------------------------------------------------------------------------------- league invitations
create table if not exists public.league_invitations (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  inviter_id uuid not null references public.profiles(id) on delete cascade,
  invitee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint league_invitations_not_self check (inviter_id <> invitee_id)
);
create unique index if not exists league_invitations_one_pending on public.league_invitations (league_id, invitee_id) where status = 'pending';
create index if not exists league_invitations_invitee_idx on public.league_invitations (invitee_id, status);
create index if not exists league_invitations_inviter_idx on public.league_invitations (inviter_id, created_at desc);

alter table public.league_invitations enable row level security;
revoke all on public.league_invitations from anon, authenticated;
grant select on public.league_invitations to authenticated;
grant all on public.league_invitations to service_role;
drop policy if exists league_invitations_read_own on public.league_invitations;
create policy league_invitations_read_own on public.league_invitations
  for select to authenticated using (inviter_id = auth.uid() or invitee_id = auth.uid());

-- Captains only, private leagues only, human members the captain actively follows.
create or replace function public.invite_to_league(p_league uuid, p_invitee uuid)
returns uuid
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare me profiles; l leagues; v_inv profiles; v_id uuid; v_last timestamptz;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if coalesce(me.is_ai_participant, false) or me.is_banned then raise exception 'not_allowed'; end if;
  if not coalesce(me.is_18_attested, false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(me.responsible_play_locked, false) then raise exception 'Your account is on a break'; end if;
  select * into l from leagues where id = p_league and archived_at is null;
  if l.id is null then raise exception 'league_not_found'; end if;
  if l.public_key is not null then raise exception 'public_league'; end if;
  if not exists (select 1 from league_members where league_id = l.id and user_id = me.id and role = 'captain' and left_at is null) then
    raise exception 'not_captain';
  end if;
  select * into v_inv from profiles where id = p_invitee;
  if v_inv.id is null or v_inv.is_banned or coalesce(v_inv.is_ai_participant, false) then raise exception 'invitee_not_allowed'; end if;
  if not exists (select 1 from member_follows where follower_id = me.id and followee_id = v_inv.id and status = 'active') then
    raise exception 'not_following';
  end if;
  if exists (select 1 from league_members where league_id = l.id and user_id = v_inv.id and left_at is null) then
    raise exception 'already_member';
  end if;
  if (select count(*) from league_members where league_id = l.id and left_at is null) >= l.max_members then
    raise exception 'league_full';
  end if;
  if (select count(*) from league_invitations where inviter_id = me.id and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'limit_daily_invites';
  end if;
  if exists (select 1 from league_invitations where league_id = l.id and invitee_id = v_inv.id and status = 'pending') then
    raise exception 'already_invited';
  end if;
  -- A declined invitation is not repeated for a week.
  select max(responded_at) into v_last from league_invitations
   where league_id = l.id and invitee_id = v_inv.id and status = 'declined';
  if v_last is not null and v_last > now() - interval '7 days' then raise exception 'recently_declined'; end if;

  insert into league_invitations (league_id, inviter_id, invitee_id) values (l.id, me.id, v_inv.id) returning id into v_id;
  insert into public.notifications (title, message, category, target_url, recipient_id, audience, visibility)
  values (me.username || ' invited you to ' || l.name,
          'Accept or decline in Invitations on the Mini-Leagues page. Free to play, no entry fee and no money.',
          'Leagues', '/leagues#invitations', v_inv.id, 'all', 'members');
  return v_id;
end $$;
revoke all on function public.invite_to_league(uuid, uuid) from public, anon;
grant execute on function public.invite_to_league(uuid, uuid) to authenticated;

create or replace function public.respond_league_invitation(p_id uuid, p_accept boolean)
returns uuid
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare inv league_invitations; l leagues; v_name text;
begin
  select * into inv from league_invitations where id = p_id and invitee_id = auth.uid() and status = 'pending' for update;
  if inv.id is null then raise exception 'invitation_not_found'; end if;
  select * into l from leagues where id = inv.league_id and archived_at is null;
  if l.id is null then
    update league_invitations set status = 'cancelled', responded_at = now() where id = inv.id;
    raise exception 'league_not_found';
  end if;
  if p_accept then
    -- Same checks and limits as joining with the invite code (18+, break, slots, full league).
    perform public.join_league(l.invite_code);
    update league_invitations set status = 'accepted', responded_at = now() where id = inv.id;
    select username into v_name from profiles where id = inv.invitee_id;
    insert into public.notifications (title, message, category, target_url, recipient_id, audience, visibility)
    values (coalesce(v_name, 'A member') || ' joined ' || l.name, 'They accepted your invitation.', 'Leagues',
            '/leagues/' || l.id, inv.inviter_id, 'all', 'members');
  else
    update league_invitations set status = 'declined', responded_at = now() where id = inv.id;
  end if;
  return l.id;
end $$;
revoke all on function public.respond_league_invitation(uuid, boolean) from public, anon;
grant execute on function public.respond_league_invitation(uuid, boolean) to authenticated;

create or replace function public.cancel_league_invitation(p_id uuid)
returns void
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
begin
  update league_invitations i set status = 'cancelled', responded_at = now()
   where i.id = p_id and i.status = 'pending'
     and (i.inviter_id = auth.uid()
          or exists (select 1 from league_members m where m.league_id = i.league_id and m.user_id = auth.uid() and m.role = 'captain' and m.left_at is null));
end $$;
revoke all on function public.cancel_league_invitation(uuid) from public, anon;
grant execute on function public.cancel_league_invitation(uuid) to authenticated;

-- Invitations waiting for the signed-in member.
create or replace function public.my_league_invitations()
returns table (id uuid, league_id uuid, league_name text, inviter_username text, inviter_avatar_url text, members bigint, invited_at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select i.id, l.id, l.name, p.username, p.avatar_url,
         (select count(*) from league_members m where m.league_id = l.id and m.left_at is null),
         i.created_at
    from league_invitations i
    join leagues l on l.id = i.league_id and l.archived_at is null
    join profiles p on p.id = i.inviter_id and p.is_banned = false
   where i.invitee_id = auth.uid() and i.status = 'pending'
   order by i.created_at desc
   limit 50;
$$;
revoke all on function public.my_league_invitations() from public, anon;
grant execute on function public.my_league_invitations() to authenticated;

-- For a captain: people they actively follow who could be invited, and the invitations already sent.
create or replace function public.invitable_followees(p_league uuid)
returns table (user_id uuid, username text, avatar_url text)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select p.id, p.username, p.avatar_url
    from member_follows f join profiles p on p.id = f.followee_id
   where f.follower_id = auth.uid() and f.status = 'active'
     and p.is_banned = false and coalesce(p.is_ai_participant, false) = false
     and exists (select 1 from league_members c where c.league_id = p_league and c.user_id = auth.uid() and c.role = 'captain' and c.left_at is null)
     and not exists (select 1 from league_members m where m.league_id = p_league and m.user_id = p.id and m.left_at is null)
     and not exists (select 1 from league_invitations i where i.league_id = p_league and i.invitee_id = p.id and i.status = 'pending')
   order by p.username
   limit 200;
$$;
revoke all on function public.invitable_followees(uuid) from public, anon;
grant execute on function public.invitable_followees(uuid) to authenticated;

create or replace function public.league_invitations_sent(p_league uuid)
returns table (id uuid, invitee_username text, status text, invited_at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select i.id, p.username, i.status, i.created_at
    from league_invitations i join profiles p on p.id = i.invitee_id
   where i.league_id = p_league
     and exists (select 1 from league_members c where c.league_id = p_league and c.user_id = auth.uid() and c.role = 'captain' and c.left_at is null)
   order by i.created_at desc
   limit 50;
$$;
revoke all on function public.league_invitations_sent(uuid) from public, anon;
grant execute on function public.league_invitations_sent(uuid) to authenticated;

-- --------------------------------------------------------------------------------------- data export (POPIA access)
create or replace function private.export_my_data()
returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v_uid uuid := auth.uid();
  v_clicks jsonb := null;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if to_regclass('public.affiliate_clicks') is not null then
    execute 'select coalesce(jsonb_agg(to_jsonb(c)), ''[]''::jsonb) from public.affiliate_clicks c where c.user_id = $1'
      into v_clicks using v_uid;
  end if;

  return jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) - 'role' from public.profiles p where p.id = v_uid),
    'consents', coalesce((select jsonb_agg(to_jsonb(c) order by c.seq) from public.consent_records c where c.user_id = v_uid), '[]'::jsonb),
    'predictions', coalesce((select jsonb_agg(to_jsonb(pr) order by pr.seq) from public.predictions pr where pr.user_id = v_uid), '[]'::jsonb),
    'league_score_picks', coalesce((select jsonb_agg(jsonb_build_object('fixture_id', s.fixture_id, 'home_goals', s.home_goals,
        'away_goals', s.away_goals, 'created_at', s.created_at, 'updated_at', s.updated_at) order by s.created_at)
      from public.league_score_picks s where s.user_id = v_uid), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at) from public.reports r where r.reporter_id = v_uid), '[]'::jsonb),
    'affiliate_clicks', v_clicks,
    'following', coalesce((select jsonb_agg(jsonb_build_object('member', pp.username, 'status', f.status, 'since', f.created_at) order by f.created_at)
      from public.member_follows f join public.profiles pp on pp.id = f.followee_id where f.follower_id = v_uid), '[]'::jsonb),
    'follow_requests_received', coalesce((select jsonb_agg(jsonb_build_object('member', pp.username, 'since', f.created_at) order by f.created_at)
      from public.member_follows f join public.profiles pp on pp.id = f.follower_id where f.followee_id = v_uid and f.status = 'pending'), '[]'::jsonb),
    'approve_followers', coalesce((select s.require_approval from public.member_follow_settings s where s.user_id = v_uid), false),
    'league_invitations', coalesce((select jsonb_agg(jsonb_build_object('league_id', i.league_id,
        'role', case when i.inviter_id = v_uid then 'inviter' else 'invitee' end,
        'other_member', pp.username, 'status', i.status, 'invited_at', i.created_at, 'responded_at', i.responded_at) order by i.created_at)
      from public.league_invitations i
      join public.profiles pp on pp.id = case when i.inviter_id = v_uid then i.invitee_id else i.inviter_id end
      where i.inviter_id = v_uid or i.invitee_id = v_uid), '[]'::jsonb),
    'community_badges', coalesce((select jsonb_agg(jsonb_build_object('badge', b.badge_key, 'week', b.period_key, 'rank', b.rank,
        'source', b.source, 'earned_at', b.awarded_at) order by b.awarded_at)
      from public.member_badges b where b.user_id = v_uid and b.revoked_at is null), '[]'::jsonb)
  );
end;
$function$;

-- ---------------------------------------------------------------------------------------------------- legal notice
insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-20-follow-requests-invitations', now(), '/privacy')
on conflict (kind, version) do nothing;
