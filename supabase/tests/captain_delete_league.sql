-- Plain SQL assertions for supabase/migrations/20261225204500_captain_delete_league.sql.
-- One transaction, rolled back at the end. Failures start with "ASSERT FAILED".

begin;

create temp table t_u (n int, id uuid);
insert into t_u select n, gen_random_uuid() from generate_series(1, 5) n;
insert into auth.users (id, email, email_confirmed_at)
  select id, 'delete' || n || '@example.invalid', now() from t_u;
insert into public.profiles (id, username, display_name, is_18_attested, birth_year, popia_consent_at, role)
  select id, 'delete_' || n, 'Delete ' || n, true, 1990, now(), case when n = 5 then 'admin' else 'user' end from t_u;
grant select on t_u to authenticated, service_role;

create or replace function pg_temp.act_as(p_n int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', (select id from t_u where n = p_n), 'role', 'authenticated', 'aal', 'aal2')::text, true);
$$;

create or replace function pg_temp.make_league(p_owner int, p_public boolean default false)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into public.leagues (name, slug, owner_id, invite_code, max_members, public_key, created_at)
  values ('Friday Five', 'test-' || substr(md5(random()::text), 1, 10), (select id from t_u where n = p_owner),
          public.gen_invite_code(), 100, case when p_public then 'test-' || substr(md5(random()::text), 1, 8) end,
          now() - interval '2 days')
  returning id into v_id;
  insert into public.league_members (league_id, user_id, role) values (v_id, (select id from t_u where n = p_owner), 'captain');
  return v_id;
end $$;

create or replace function pg_temp.try_delete(p_n int, p_league uuid) returns text language plpgsql as $$
declare v text;
begin
  perform pg_temp.act_as(p_n);
  set local role authenticated;
  begin v := public.delete_league(p_league)::text; exception when others then v := sqlerrm; end;
  reset role;
  return v;
end $$;

-- 1. Only the captain, only a private league, never a visitor.
do $$
declare v_l uuid := pg_temp.make_league(1); v_p uuid := pg_temp.make_league(1, true); v text;
begin
  insert into league_members (league_id, user_id) select v_l, id from t_u where n = 2;
  v := pg_temp.try_delete(2, v_l);
  if v <> 'Only the captain can do that' then raise exception 'ASSERT FAILED: a member deleted: %', v; end if;
  v := pg_temp.try_delete(5, v_l);
  if v <> 'Only the captain can do that' then raise exception 'ASSERT FAILED: an admin used the captain route: %', v; end if;
  v := pg_temp.try_delete(1, v_p);
  if v <> 'public_league' then raise exception 'ASSERT FAILED: a public league was deleted: %', v; end if;
  v := pg_temp.try_delete(1, gen_random_uuid());
  if v <> 'league_not_found' then raise exception 'ASSERT FAILED: unknown league: %', v; end if;
  if exists (select 1 from leagues where id in (v_l, v_p) and (archived_at is not null or deleted_at is not null)) then
    raise exception 'ASSERT FAILED: a refused delete changed a league';
  end if;
  if has_function_privilege('anon', 'public.delete_league(uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.leagues_purge_deleted()', 'execute')
     or has_table_privilege('authenticated', 'public.leagues', 'delete')
     or has_table_privilege('authenticated', 'public.leagues', 'update') then
    raise exception 'ASSERT FAILED: a way round the function is open';
  end if;
end $$;

-- 2. The delete closes the league for everyone, cancels invitations and tells current members once.
do $$
declare v_l uuid := pg_temp.make_league(1); v_code text; v text; v_n int; v_used int; v_capt int;
begin
  select invite_code into v_code from leagues where id = v_l;
  insert into league_members (league_id, user_id) select v_l, id from t_u where n = 2;
  insert into league_members (league_id, user_id, left_at) select v_l, id, now() from t_u where n = 3; -- left earlier
  insert into league_invitations (league_id, inviter_id, invitee_id)
    select v_l, (select id from t_u where n = 1), (select id from t_u where n = 4);
  insert into fantasy_leagues (league_id, added_by, active) select v_l, id, true from t_u where n = 1;
  perform pg_temp.act_as(2);
  if not public.is_league_member(v_l) then raise exception 'ASSERT FAILED: a member is not a member'; end if;
  v_used := private.league_slots_used((select id from t_u where n = 2));
  v_capt := private.leagues_captained((select id from t_u where n = 1));

  v := pg_temp.try_delete(1, v_l);
  if v <> '1' then raise exception 'ASSERT FAILED: told % members, not 1', v; end if;
  v := pg_temp.try_delete(1, v_l);
  if v <> '0' then raise exception 'ASSERT FAILED: a second tap: %', v; end if;

  select count(*) into v_n from notifications where title = 'Friday Five was deleted'
    and recipient_id = (select id from t_u where n = 2);
  if v_n <> 1 then raise exception 'ASSERT FAILED: member got % notifications', v_n; end if;
  if exists (select 1 from notifications where title = 'Friday Five was deleted'
             and recipient_id is distinct from (select id from t_u where n = 2)) then
    raise exception 'ASSERT FAILED: someone else was told';
  end if;
  if exists (select 1 from league_invitations where league_id = v_l and status = 'pending') then
    raise exception 'ASSERT FAILED: an invitation is still open'; end if;
  if exists (select 1 from fantasy_leagues where league_id = v_l and active) then
    raise exception 'ASSERT FAILED: Fantasy Arena is still on'; end if;
  if exists (select 1 from league_preview(v_code)) then raise exception 'ASSERT FAILED: the invite still opens'; end if;
  if private.league_slots_used((select id from t_u where n = 2)) <> v_used - 1 then
    raise exception 'ASSERT FAILED: the league still takes a place'; end if;
  if private.leagues_captained((select id from t_u where n = 1)) <> v_capt - 1 then
    raise exception 'ASSERT FAILED: the captain still has it in their count'; end if;

  -- What the member and the captain can still read or do.
  for i in 1..2 loop
    perform pg_temp.act_as(i);
    set local role authenticated;
    select count(*) into v_n from (select id from leagues where id = v_l
      union all select user_id from league_members where league_id = v_l
      union all select user_id from league_standings(v_l)) x;
    v := null;
    begin perform public.join_league(v_code); exception when others then v := sqlerrm; end;
    reset role;
    if v_n <> 0 then raise exception 'ASSERT FAILED: user % still reads the deleted league', i; end if;
    if v is distinct from 'Invite not found' then raise exception 'ASSERT FAILED: join after delete: %', v; end if;
  end loop;
  perform pg_temp.act_as(1);
  v := null;
  set local role authenticated;
  begin perform public.regenerate_invite(v_l); exception when others then v := sqlerrm; end;
  reset role;
  if v is distinct from 'Only the captain can do that' then raise exception 'ASSERT FAILED: new invite link for a deleted league'; end if;

  -- 3. An admin sees it was deleted and can restore it.
  perform pg_temp.act_as(5);
  set local role authenticated;
  select count(*) into v_n from admin_leagues_list() a where a.id = v_l and a.deleted_at is not null;
  perform public.admin_league_set_archived(v_l, false);
  reset role;
  if v_n <> 1 then raise exception 'ASSERT FAILED: the admin list does not show the deletion'; end if;
  perform pg_temp.act_as(2);
  if not public.is_league_member(v_l) or not exists (select 1 from league_preview(v_code)) then
    raise exception 'ASSERT FAILED: restore did not bring the league back'; end if;
end $$;

-- 3b. A member who uses Puntr in Afrikaans is told in Afrikaans.
do $$
declare v_l uuid := pg_temp.make_league(1);
begin
  update profiles set language = 'af' where id = (select id from t_u where n = 3);
  insert into league_members (league_id, user_id) select v_l, id from t_u where n = 3;
  perform pg_temp.try_delete(1, v_l);
  if not exists (select 1 from notifications where title = 'Friday Five is geskrap'
                 and recipient_id = (select id from t_u where n = 3)) then
    raise exception 'ASSERT FAILED: no Afrikaans notification'; end if;
end $$;

-- 4. Archiving by an admin keeps working as before: members can still be checked, and the captain can't delete it.
do $$
declare v_l uuid := pg_temp.make_league(1); v text;
begin
  update leagues set archived_at = now() where id = v_l;
  v := pg_temp.try_delete(1, v_l);
  if v <> 'league_not_found' then raise exception 'ASSERT FAILED: deleted an archived league: %', v; end if;
  perform pg_temp.act_as(1);
  if not public.is_league_member(v_l) then raise exception 'ASSERT FAILED: admin archive changed membership'; end if;
end $$;

-- 5. Erased after 30 days, not before; archived and live leagues stay.
do $$
declare v_old uuid := pg_temp.make_league(1); v_new uuid := pg_temp.make_league(1); v_arch uuid := pg_temp.make_league(1);
begin
  update leagues set archived_at = now() - interval '31 days', deleted_at = now() - interval '31 days' where id = v_old;
  update leagues set archived_at = now() - interval '29 days', deleted_at = now() - interval '29 days' where id = v_new;
  update leagues set archived_at = now() - interval '90 days' where id = v_arch;
  insert into league_join_events (league_id, user_id, via, invite_code) select v_old, id, 'invite_link', 'ABCDEFG' from t_u where n = 2;
  if public.leagues_purge_deleted() <> 1 then raise exception 'ASSERT FAILED: purge count'; end if;
  if exists (select 1 from leagues where id = v_old) or exists (select 1 from league_members where league_id = v_old)
     or exists (select 1 from league_join_events where league_id = v_old) then
    raise exception 'ASSERT FAILED: the old league is not erased'; end if;
  if (select count(*) from leagues where id in (v_new, v_arch)) <> 2 then
    raise exception 'ASSERT FAILED: purge took too much'; end if;
end $$;

rollback;
select 'captain_delete_league: all assertions passed' as result;
