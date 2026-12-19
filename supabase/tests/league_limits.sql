-- Plain SQL assertions for supabase/migrations/20261219160000_mini_league_limits.sql.
-- One transaction, rolled back at the end. Failures start with "ASSERT FAILED".

begin;

create temp table t_u (n int, id uuid);
insert into t_u select n, gen_random_uuid() from generate_series(1, 8) n;
insert into auth.users (id, email, email_confirmed_at)
  select id, 'limits' || n || '@example.invalid', now() from t_u;
insert into public.profiles (id, username, display_name, is_18_attested, birth_year, popia_consent_at)
  select id, 'limits_' || n, 'Limits ' || n, true, 1990, now() from t_u;
grant select on t_u to authenticated, service_role;

create or replace function pg_temp.act_as(p_n int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', (select id from t_u where n = p_n), 'role', 'authenticated')::text, true);
$$;

-- Leagues made directly (as the owner of the tables), a day ago so the daily create limit doesn't apply.
create or replace function pg_temp.make_league(p_owner int, p_public boolean default false, p_max int default 100)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into public.leagues (name, slug, owner_id, invite_code, max_members, public_key, created_at)
  values ('Test league', 'test-' || substr(md5(random()::text), 1, 10), (select id from t_u where n = p_owner),
          public.gen_invite_code(), p_max,
          case when p_public then 'test-' || substr(md5(random()::text), 1, 8) end, now() - interval '2 days')
  returning id into v_id;
  insert into public.league_members (league_id, user_id, role) values (v_id, (select id from t_u where n = p_owner), 'captain');
  return v_id;
end $$;

-- 1. Defaults are readable by members and visitors.
do $$
declare r record;
begin
  set local role anon;
  select * into r from public.league_limits();
  reset role;
  if r.max_memberships <> 10 or r.max_captained <> 5 or r.default_max_members <> 100 or r.bonus_max_leagues <> 3 then
    raise exception 'ASSERT FAILED: default limits %', row_to_json(r);
  end if;
  if r.memberships_used is not null then raise exception 'ASSERT FAILED: a visitor got usage'; end if;
end $$;

-- 2. A new league is created at 100 members; the 4th new league in 24 hours is refused.
do $$
declare v_l public.leagues; v_msg text;
begin
  perform pg_temp.act_as(1);
  set local role authenticated;
  v_l := public.create_league('Office one');
  perform public.create_league('Office two');
  perform public.create_league('Office three');
  begin perform public.create_league('Office four'); exception when others then v_msg := sqlerrm; end;
  reset role;
  if v_l.max_members <> 100 then raise exception 'ASSERT FAILED: new league max_members %', v_l.max_members; end if;
  if v_msg is distinct from 'limit_daily_create' then raise exception 'ASSERT FAILED: daily create: %', v_msg; end if;
end $$;

-- 3. Captain cap: 5 private leagues captained, the 6th is refused. Public leagues an admin made don't count.
do $$
declare v_msg text; r record;
begin
  perform pg_temp.make_league(2); perform pg_temp.make_league(2); perform pg_temp.make_league(2);
  perform pg_temp.make_league(2); perform pg_temp.make_league(2, true);
  perform pg_temp.act_as(2);
  set local role authenticated;
  select * into r from public.league_limits();
  perform public.create_league('Fifth league');
  begin perform public.create_league('Sixth league'); exception when others then v_msg := sqlerrm; end;
  reset role;
  if r.captained_used <> 4 or r.memberships_used <> 4 then
    raise exception 'ASSERT FAILED: usage before the 5th: %', row_to_json(r);
  end if;
  if v_msg is distinct from 'limit_captained' then raise exception 'ASSERT FAILED: captain cap: %', v_msg; end if;
end $$;

-- 4. Joining counts: in 10 private leagues, an 11th invite is refused; a public league still joins.
do $$
declare v_l uuid; v_extra text; v_pub text; v_msg text; v_pub_id uuid; i int;
begin
  for i in 1..10 loop
    v_l := pg_temp.make_league(4);
    insert into public.league_members (league_id, user_id) values (v_l, (select id from t_u where n = 3));
  end loop;
  v_l := pg_temp.make_league(5);
  select invite_code into v_extra from public.leagues where id = v_l;
  v_pub_id := pg_temp.make_league(5, true, 2000);
  select invite_code into v_pub from public.leagues where id = v_pub_id;
  perform pg_temp.act_as(3);
  set local role authenticated;
  begin perform public.join_league(v_extra); exception when others then v_msg := sqlerrm; end;
  perform public.join_league(v_pub);
  reset role;
  if v_msg is distinct from 'limit_memberships' then raise exception 'ASSERT FAILED: membership cap on join: %', v_msg; end if;
  if not exists (select 1 from public.league_members where league_id = v_pub_id and user_id = (select id from t_u where n = 3) and left_at is null) then
    raise exception 'ASSERT FAILED: public league join was refused';
  end if;
end $$;

-- 5. A full league raises league_full; 20 joins in 24 hours stops the 21st.
do $$
declare v_full uuid; v_other uuid; v_code text; v_open text; v_msg text; v_msg2 text; i int;
begin
  v_full := pg_temp.make_league(5, false, 2);
  insert into public.league_members (league_id, user_id) values (v_full, (select id from t_u where n = 4));
  select invite_code into v_code from public.leagues where id = v_full;
  v_other := pg_temp.make_league(5);
  select invite_code into v_open from public.leagues where id = v_other;
  for i in 1..20 loop
    insert into public.league_join_events (league_id, user_id, via, inviter_id, invite_code)
    values (v_full, (select id from t_u where n = 6), 'invite_link', (select id from t_u where n = 5), v_code);
  end loop;
  perform pg_temp.act_as(6);
  set local role authenticated;
  begin perform public.join_league(v_code); exception when others then v_msg := sqlerrm; end;
  begin perform public.join_league(v_open); exception when others then v_msg2 := sqlerrm; end;
  reset role;
  if v_msg is distinct from 'league_full' then raise exception 'ASSERT FAILED: full league: %', v_msg; end if;
  if v_msg2 is distinct from 'limit_daily_join' then raise exception 'ASSERT FAILED: daily join: %', v_msg2; end if;
end $$;

-- 6. Only an admin changes the limits.
do $$
declare v_msg text;
begin
  perform pg_temp.act_as(1);
  set local role authenticated;
  begin perform public.admin_set_league_limits(20, 10, 200, 5); exception when others then v_msg := sqlerrm; end;
  reset role;
  if v_msg is distinct from 'forbidden' then raise exception 'ASSERT FAILED: non-admin changed limits: %', v_msg; end if;
end $$;

-- 7. Weekly bonus: in 5 leagues of the same 5 members, each is paid for 3 leagues; the top member wins once.
create temp table t_f (k int, id uuid);
do $$
declare k int; v uuid;
begin
  for k in 1..4 loop
    insert into public.fixtures (sport, competition, home, away, kickoff_at, provider, provider_ref)
    values ('soccer', 'Test', 'H' || k, 'A' || k, now() + interval '1 day', 'test', 'limits-' || k || '-' || gen_random_uuid())
    returning id into v;
    insert into t_f values (k, v);
  end loop;
end $$;
grant select on t_f to authenticated;

do $$
declare v_l uuid; i int; u int; j int;
begin
  for i in 1..5 loop
    v_l := pg_temp.make_league(7);
    update public.leagues set starts_at = now() - interval '1 hour' where id = v_l;
    insert into public.league_members (league_id, user_id) select v_l, id from t_u where n in (1, 2, 3, 8);
  end loop;
  for u in select n from t_u where n in (1, 2, 3, 7, 8) loop
    perform pg_temp.act_as(u);
    set local role authenticated;
    for j in 1..4 loop
      perform public.create_prediction((select id from t_f where t_f.k = j), '1X2', 'home', null, 1.80, 3, null);
    end loop;
    reset role;
  end loop;
  -- Member 7 wins all 4, everyone else wins 3 of 4.
  insert into public.settlement_events (prediction_id, result, units, source)
  select p.id, case when f.k = 4 and p.user_id <> (select id from t_u where n = 7) then 'lost' else 'won' end, 0.8, 'auto'
  from public.predictions p join t_f f on f.id = p.fixture_id;
end $$;

do $$
declare v_week date := (date_trunc('week', now() at time zone 'Africa/Johannesburg'))::date; v_active int; v_win int; v_other int; v_owin int;
begin
  perform public.award_league_weekly_bonuses(v_week);
  select count(*) filter (where rule_code = 'league_active'), count(*) filter (where rule_code = 'league_week_win')
    into v_active, v_win
  from public.puntpoints_ledger where user_id = (select id from t_u where n = 7) and ref_id like '%:' || v_week;
  select count(*) filter (where rule_code = 'league_active'), count(*) filter (where rule_code = 'league_week_win')
    into v_other, v_owin
  from public.puntpoints_ledger where user_id = (select id from t_u where n = 8) and ref_id like '%:' || v_week;
  if v_active <> 3 then raise exception 'ASSERT FAILED: top member paid for % leagues, expected 3', v_active; end if;
  if v_win <> 1 then raise exception 'ASSERT FAILED: top member won % times, expected 1', v_win; end if;
  if v_other <> 3 or v_owin <> 0 then raise exception 'ASSERT FAILED: other member paid % leagues, % wins', v_other, v_owin; end if;
  -- A second run pays nothing more.
  perform public.award_league_weekly_bonuses(v_week);
  if (select count(*) from public.puntpoints_ledger where user_id = (select id from t_u where n = 7) and ref_id like '%:' || v_week) <> 4 then
    raise exception 'ASSERT FAILED: a second run paid again';
  end if;
end $$;

select 'league_limits: all assertions passed' as result;
rollback;
