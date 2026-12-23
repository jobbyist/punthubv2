-- Rolls back. Passes when it ends with AMBASSADOR_FESTIVE_TESTS_PASSED. Needs the Festive League and two spare member ids.
-- Set test.amb (an ambassador's user id not in the league) and test.friend (another member not in the league) first.
do $$
declare v_amb uuid := current_setting('test.amb')::uuid; v_friend uuid := current_setting('test.friend')::uuid;
  v_a public.marketing_ambassadors%rowtype; v_l public.leagues%rowtype; v_p jsonb; v_by uuid;
begin
  select * into v_a from public.marketing_ambassadors where user_id = v_amb;
  select * into v_l from public.leagues where public_key = 'festive-2026';
  assert private.ambassador_festive_progress(v_a.id) is null, 'hidden before start';
  assert private.start_ambassador_festive(v_a.id, current_date, current_date + 29) = 'queued';
  assert private.start_ambassador_festive(v_a.id, current_date, current_date + 29) = 'already_started';
  assert (select trial_ends_at >= current_date + 29 from public.marketing_ambassadors where id = v_a.id);
  -- Joins first, code saved later.
  perform set_config('request.jwt.claims', json_build_object('sub', v_amb, 'role', 'authenticated')::text, true);
  perform public.join_league(v_l.invite_code, null, null);
  assert (select role from public.league_members where league_id = v_l.id and user_id = v_amb) = 'co_captain';
  assert not exists (select 1 from public.ambassador_messages where ambassador_id = v_a.id and event = 'festive_voucher');
  begin perform public.admin_set_ambassador_voucher(v_a.id, 'CODE-1234', 100); raise exception 'not admin';
  exception when others then assert sqlerrm = 'Administrators only', sqlerrm; end;
  insert into public.ambassador_vouchers (ambassador_id, value_zar, code) values (v_a.id, 100, 'CODE-1234');
  assert private.ambassador_release_voucher(v_a.id);
  assert not private.ambassador_release_voucher(v_a.id), 'sent once';
  assert (select data ->> 'code' from public.ambassador_messages where ambassador_id = v_a.id and event = 'festive_voucher') = 'CODE-1234';
  -- An existing member joining through the ambassador's code is counted, without saying who.
  perform set_config('request.jwt.claims', json_build_object('sub', v_friend, 'role', 'authenticated')::text, true);
  perform public.join_league(v_l.invite_code, null, lower(v_a.referral_code));
  assert (select role from public.league_members where league_id = v_l.id and user_id = v_friend) = 'member';
  v_p := private.ambassador_festive_progress(v_a.id);
  assert (v_p ->> 'joins')::int = 1 and (v_p ->> 'joined')::boolean, v_p::text;
  -- A league that is not part of the campaign never adds active players.
  update public.league_members set left_at = now() where league_id = v_l.id and user_id = v_friend;
  insert into public.leagues (name, slug, owner_id, invite_code, season_key) values ('Other league', 'other-league-test', v_friend, 'TESTAAA', 'ongoing');
  insert into public.league_members (league_id, user_id, role) select id, v_friend, 'captain' from public.leagues where invite_code = 'TESTAAA';
  assert (private.ambassador_festive_progress(v_a.id) ->> 'active')::int = 0, 'unrelated league counted';
  update public.league_members set left_at = null where league_id = v_l.id and user_id = v_friend;
  -- The ambassador's own league supplies the link for the private-league graphic.
  insert into public.leagues (name, slug, owner_id, invite_code, season_key) values ('Own league', 'own-league-test', v_amb, 'TESTBBB', 'ongoing');
  insert into public.league_members (league_id, user_id, role) select id, v_amb, 'captain' from public.leagues where invite_code = 'TESTBBB';
  assert private.ambassador_festive_progress(v_a.id) ->> 'privateInviteCode' = 'TESTBBB';
  -- Totals survive the league being archived; its link does not.
  update public.leagues set archived_at = now() where id = v_l.id;
  assert (private.ambassador_festive_progress(v_a.id) ->> 'joins')::int = 1;
  assert private.ambassador_festive_progress(v_a.id) ->> 'inviteCode' is null;
  -- Joined before the campaign started: promoted, and the voucher released, when it starts.
  update public.leagues set archived_at = null where id = v_l.id;
  update public.league_members set role = 'member' where league_id = v_l.id and user_id = v_amb;
  delete from public.ambassador_messages where ambassador_id = v_a.id and event like 'festive%';
  update public.ambassador_vouchers set released_at = null where ambassador_id = v_a.id;
  assert private.start_ambassador_festive(v_a.id, current_date, current_date + 29) = 'queued';
  assert (select role from public.league_members where league_id = v_l.id and user_id = v_amb) = 'co_captain';
  assert (select count(*) from public.ambassador_messages where ambassador_id = v_a.id and event = 'festive_voucher') = 1;
  -- Recruiting pays once, and only from 5 active players.
  insert into public.marketing_ambassadors (full_name, status) values ('Recruiter', 'trial') returning id into v_by;
  update public.marketing_ambassadors set recruited_by = v_by where id = v_a.id;
  perform private.accrue_ambassador_recruits();
  assert not exists (select 1 from public.marketing_ambassador_commissions where ambassador_id = v_by), 'paid too early';
  create or replace function private.ambassador_festive_progress(p_id uuid) returns jsonb language sql stable as 'select ''{"active":5}''::jsonb';
  perform private.accrue_ambassador_recruits();
  perform private.accrue_ambassador_recruits();
  assert (select count(*) = 1 and sum(commission_amount) = 50 and min(status) = 'pending' from public.marketing_ambassador_commissions where ambassador_id = v_by);
  assert v_p::text not like '%' || v_friend || '%';
  raise exception 'AMBASSADOR_FESTIVE_TESTS_PASSED %', v_p;
end $$;
