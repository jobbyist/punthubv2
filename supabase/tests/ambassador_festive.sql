-- Rolls back. Passes when it ends with AMBASSADOR_FESTIVE_TESTS_PASSED. Needs the Festive League and two spare member ids.
-- Set test.amb (an ambassador's user id not in the league) and test.friend (another member not in the league) first.
do $$
declare v_amb uuid := current_setting('test.amb')::uuid; v_friend uuid := current_setting('test.friend')::uuid;
  v_a public.marketing_ambassadors%rowtype; v_l public.leagues%rowtype; v_p jsonb;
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
  assert v_p::text not like '%' || v_friend || '%';
  raise exception 'AMBASSADOR_FESTIVE_TESTS_PASSED %', v_p;
end $$;
