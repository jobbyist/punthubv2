-- Duels: a member on a break, or self-excluded, can no longer start, receive or accept a duel (25 Dec 2026).
--
-- create_duel, accept_duel and duel_check_stake checked age, bans and suspensions, but never
-- profiles.responsible_play_locked. The app and the row-level security guard already keep a locked member out of
-- almost everything, but these are security definer functions, so a direct call to the API still went through.
--
--   * The member starting or accepting a duel gets 'on_break'.
--   * Challenging a member who is on a break gets 'recipient_unavailable', the same answer as for any other member
--     who cannot duel, so nobody can find out that a member is on a break.
--   * A challenge whose challenger has since started a break can't be accepted ('duel_unavailable'). It expires at
--     kick-off and any stake goes back, as before. Declining or cancelling a duel still works during a break.
--   * The stake check refuses a locked member as well, so nothing that reuses it can skip the rule.
--   * Accepting holds both profiles, so a break that starts in the same moment is never missed.
--
-- Everything else in the three functions is unchanged. Grants are kept by create or replace.

CREATE OR REPLACE FUNCTION private.create_duel(p_fixture uuid, p_opponent text, p_stake integer, p_picks jsonb, p_message text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles;
  v_opp public.profiles;
  v_fixture public.fixtures;
  v_markets text[];
  v_problem text;
  v_id uuid;
  v_stake integer := coalesce(p_stake, 0);
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not public.mvp_open() then raise exception 'not_launched' using errcode = 'P0001'; end if;
  if not public.setting_bool('duels_enabled', true) then raise exception 'duels_paused' using errcode = 'P0001'; end if;
  if p_message is not null and char_length(p_message) > 140 then raise exception 'note_too_long' using errcode = 'P0001'; end if;
  v_markets := public.duel_check_picks(p_picks);

  perform pg_advisory_xact_lock(hashtext('puntpoints:' || v_uid::text));
  select * into v_me from public.profiles where id = v_uid;
  v_problem := public.member_can_transact(v_me);
  if v_problem is not null then raise exception '%', v_problem using errcode = 'P0001'; end if;
  if v_me.responsible_play_locked then raise exception 'on_break' using errcode = 'P0001'; end if;

  select * into v_fixture from public.fixtures where id = p_fixture;
  if not found or v_fixture.status <> 'scheduled' or v_fixture.kickoff_at <= now() + interval '5 minutes' then
    raise exception 'fixture_closed' using errcode = 'P0001';
  end if;
  if v_fixture.sport <> 'soccer' then raise exception 'fixture_closed' using errcode = 'P0001'; end if;

  if p_opponent is not null and btrim(p_opponent) <> '' then
    select * into v_opp from public.profiles where username = lower(ltrim(btrim(p_opponent), '@'));
    if not found or v_opp.username::text like 'deleted-%' then raise exception 'recipient_not_found' using errcode = 'P0001'; end if;
    if v_opp.id = v_uid then raise exception 'self_duel' using errcode = 'P0001'; end if;
    -- Same answer as any other unavailable member: a break is private.
    if v_opp.responsible_play_locked or public.member_can_transact(v_opp) is not null then raise exception 'recipient_unavailable' using errcode = 'P0001'; end if;
    if (select count(*) from public.duels
        where created_at > now() - interval '7 days'
          and status not in ('declined', 'cancelled', 'expired')
          and ((challenger = v_uid and opponent = v_opp.id) or (challenger = v_opp.id and opponent = v_uid)))
       >= public.setting_int('duel_pair_weekly_limit', 3) then
      raise exception 'pair_limit' using errcode = 'P0001';
    end if;
  end if;

  if (select count(*) from public.duels where challenger = v_uid and status = 'pending')
     >= public.setting_int('duel_open_limit', 3) then
    raise exception 'open_limit' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.duels where fixture_id = p_fixture and challenger = v_uid
             and status in ('pending', 'active') and opponent is not distinct from v_opp.id) then
    raise exception 'duplicate_duel' using errcode = 'P0001';
  end if;
  perform public.duel_check_stake(v_uid, v_stake);

  insert into public.duels (fixture_id, challenger, opponent, stake, markets, message)
  values (p_fixture, v_uid, v_opp.id, v_stake, v_markets, nullif(btrim(p_message), ''))
  returning id into v_id;
  insert into public.duel_picks (duel_id, user_id, market, selection)
  select v_id, v_uid, x->>'market', x->>'selection' from jsonb_array_elements(p_picks) x;
  if v_stake > 0 then
    insert into public.puntpoints_ledger (user_id, kind, points, ref_id, reason)
    values (v_uid, 'duel_stake', -v_stake, v_id::text, 'Duel stake held');
  end if;
  if v_opp.id is not null then
    perform public.duel_notify(v_opp.id, 'You have been challenged to a duel',
            '@' || v_me.username || ' challenged you on ' || v_fixture.home || ' vs ' || v_fixture.away || '.',
            '/duels/' || v_id::text);
  end if;
  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION private.accept_duel(p_duel uuid, p_picks jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles;
  v_duel public.duels;
  v_kickoff timestamptz;
  v_markets text[];
  v_problem text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not public.mvp_open() then raise exception 'not_launched' using errcode = 'P0001'; end if;
  if not public.setting_bool('duels_enabled', true) then raise exception 'duels_paused' using errcode = 'P0001'; end if;
  v_markets := public.duel_check_picks(p_picks);

  perform pg_advisory_xact_lock(hashtext('puntpoints:' || v_uid::text));
  select * into v_duel from public.duels where id = p_duel for update;
  if not found or v_duel.status <> 'pending' then raise exception 'duel_unavailable' using errcode = 'P0001'; end if;
  if v_duel.challenger = v_uid then raise exception 'self_duel' using errcode = 'P0001'; end if;
  if v_duel.opponent is not null and v_duel.opponent <> v_uid then raise exception 'duel_unavailable' using errcode = 'P0001'; end if;
  -- Both profiles are held (in id order, so two accepts can't block each other) until this finishes: a break that starts
  -- at the same moment waits, or is seen by the two checks below.
  perform 1 from public.profiles where id in (v_uid, v_duel.challenger) order by id for no key update;
  if exists (select 1 from public.profiles where id = v_duel.challenger and responsible_play_locked) then
    raise exception 'duel_unavailable' using errcode = 'P0001';
  end if;
  select kickoff_at into v_kickoff from public.fixtures where id = v_duel.fixture_id;
  if v_kickoff <= now() then raise exception 'fixture_closed' using errcode = 'P0001'; end if;
  if v_markets <> (select array_agg(m order by m) from unnest(v_duel.markets) m) then
    raise exception 'invalid_picks' using errcode = 'P0001';
  end if;

  select * into v_me from public.profiles where id = v_uid;
  v_problem := public.member_can_transact(v_me);
  if v_problem is not null then raise exception '%', v_problem using errcode = 'P0001'; end if;
  if v_me.responsible_play_locked then raise exception 'on_break' using errcode = 'P0001'; end if;
  if v_duel.opponent is null and (select count(*) from public.duels
      where created_at > now() - interval '7 days' and status not in ('declined', 'cancelled', 'expired', 'pending')
        and ((challenger = v_uid and opponent = v_duel.challenger) or (challenger = v_duel.challenger and opponent = v_uid)))
     >= public.setting_int('duel_pair_weekly_limit', 3) then
    raise exception 'pair_limit' using errcode = 'P0001';
  end if;
  perform public.duel_check_stake(v_uid, v_duel.stake);

  update public.duels set opponent = v_uid, status = 'active', accepted_at = now() where id = p_duel;
  insert into public.duel_picks (duel_id, user_id, market, selection)
  select p_duel, v_uid, x->>'market', x->>'selection' from jsonb_array_elements(p_picks) x;
  if v_duel.stake > 0 then
    insert into public.puntpoints_ledger (user_id, kind, points, ref_id, reason)
    values (v_uid, 'duel_stake', -v_duel.stake, p_duel::text, 'Duel stake held');
  end if;
  perform public.duel_notify(v_duel.challenger, 'Your duel was accepted',
          '@' || v_me.username || ' accepted your duel. Calls stay hidden until kick-off.', '/duels/' || p_duel::text);
  return jsonb_build_object('id', p_duel, 'status', 'active');
end;
$function$;

CREATE OR REPLACE FUNCTION public.duel_check_stake(p_user uuid, p_stake integer)
 RETURNS void
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_profile public.profiles;
  v_today integer;
begin
  if p_stake = 0 then return; end if;
  if not public.setting_bool('duels_stakes_enabled', false) then raise exception 'stakes_paused' using errcode = 'P0001'; end if;
  if p_stake < public.setting_int('duel_stake_min', 10) or p_stake > public.setting_int('duel_stake_max', 100) then
    raise exception 'invalid_amount' using errcode = 'P0001';
  end if;
  select * into v_profile from public.profiles where id = p_user;
  if coalesce(v_profile.responsible_play_locked, true) then raise exception 'on_break' using errcode = 'P0001'; end if;
  if v_profile.created_at > now() - make_interval(days => public.setting_int('transfer_min_account_days', 14)) then
    raise exception 'account_too_new' using errcode = 'P0001';
  end if;
  select coalesce(-sum(points), 0) into v_today from public.puntpoints_ledger
  where user_id = p_user and kind = 'duel_stake'
    and created_at >= date_trunc('day', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
  if v_today + p_stake > public.setting_int('duel_daily_stake_cap', 200) then raise exception 'daily_cap' using errcode = 'P0001'; end if;
  if public.puntpoints_transferable(p_user) < p_stake then raise exception 'insufficient_transferable' using errcode = 'P0001'; end if;
end;
$function$;
