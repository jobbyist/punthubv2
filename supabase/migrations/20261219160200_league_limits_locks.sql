-- Review follow-up for 20261219160000_mini_league_limits.sql (PR 758): close two races.
-- 1. Two joins to the same league at once could both take its last place: join_league now locks the league row.
-- 2. Two creates or joins by the same member at once could both pass the slot counts: both paths now take a
--    per-member advisory lock (held to the end of the transaction) before counting.
-- league_assert_can_create is also declared volatile, since it takes a lock and reads the clock.

create or replace function private.league_assert_can_create(p_user uuid)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  -- One create or join at a time per member, so two at once can't both pass the counts.
  perform pg_advisory_xact_lock(hashtext('league_slots:' || p_user::text));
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

create or replace function public.join_league(p_code text, p_utm jsonb default null, p_ref text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare me profiles; l leagues; v_ref uuid;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if not coalesce(me.is_18_attested,false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(me.responsible_play_locked,false) then raise exception 'Your account is on a break'; end if;
  -- The league row lock serialises joins to one league, so two at once can't both take its last place.
  select * into l from leagues where invite_code = upper(trim(p_code)) and archived_at is null for update;
  if l.id is null then raise exception 'Invite not found'; end if;
  if exists (select 1 from league_members where league_id=l.id and user_id=me.id and left_at is null) then
    return l.id;
  end if;
  if (select count(*) from league_members where league_id=l.id and left_at is null) >= l.max_members then
    raise exception 'league_full';
  end if;
  -- Public leagues never use up a slot.
  if l.public_key is null then
    perform pg_advisory_xact_lock(hashtext('league_slots:' || me.id::text));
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
