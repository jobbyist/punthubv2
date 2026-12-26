-- Rolls back. Passes when it ends with MARKET_FEATURES_TESTS_PASSED. Runs on a scratch database with the app's tables
-- and no other matches, picks or alert settings.
begin;
do $$
declare
  ad uuid := '00000000-0000-0000-0000-00000000000d'; f1 uuid := '00000000-0000-0000-0000-0000000000f1';
  f2 uuid := '00000000-0000-0000-0000-0000000000f2'; f3 uuid := '00000000-0000-0000-0000-0000000000f3';
  m uuid[] := array(select ('00000000-0000-0000-0000-0000000000a' || g)::uuid from generate_series(1, 6) g);
  ai uuid := '00000000-0000-0000-0000-0000000000b1';
  j jsonb; n int; i int; fx uuid; wk date;
begin
  insert into public.profiles (id, username, display_name, role) values (ad, 'boss', 'Boss', 'admin');
  insert into public.profiles (id, username, display_name) select m[g], 'm' || g, 'M' || g from generate_series(1, 6) g;
  insert into public.profiles (id, username, display_name, is_ai_participant) values (ai, 'bot', 'Bot', true);
  insert into public.fixtures (id, competition, home, away, kickoff_at) values
    (f1, 'Premier League', 'Marula Stars', 'Savanna Town', now() + interval '2 days'),
    (f2, 'Championship', 'Karoo United', 'Protea Park', now() + interval '3 days');
  insert into public.fixture_odds (fixture_id, own_prices, market_prices, market_covers, market_at)
    select x, '{"1X2:home":2.2,"1X2:draw":3.6,"1X2:away":3.75}', '{"1X2:home":2.0,"1X2:draw":4.0,"1X2:away":4.0}', '{1X2,DC}', now() from unnest(array[f1, f2]) x;

  -- Off: nobody sees anything, admins included; members can't open it.
  perform set_config('request.jwt.claims', json_build_object('sub', ad)::text, true);
  assert public.market_moves() is null and public.market_features() -> 'open' = '[]';
  perform public.admin_set_market_feature('market_moves', 'admins');
  assert public.market_moves() = '[]' and public.market_features() -> 'open' = '["market_moves"]' and public.market_features() -> 'everyone' = '[]';
  perform set_config('request.jwt.claims', json_build_object('sub', m[1])::text, true);
  assert public.market_moves() is null;
  begin perform public.admin_set_market_feature('market_moves', 'on'); raise exception 'member'; exception when others then assert sqlerrm = 'forbidden', sqlerrm; end;
  begin perform public.market_save_alerts(true, 3, 'all'); raise exception 'closed'; exception when others then assert sqlerrm = 'not_open', sqlerrm; end;
  perform set_config('request.jwt.claims', json_build_object('sub', ad)::text, true);
  perform public.admin_set_market_feature('market_moves', 'on');

  -- Points: nothing on the first check, the opening price on the second, small moves and one-check moves ignored.
  assert private.market_record_points(jsonb_build_array(jsonb_build_object('id', f1, 'now', '[50,25,25]'::jsonb, 'before', null))) = 0;
  assert private.market_record_points(jsonb_build_array(jsonb_build_object('id', f1, 'now', '[50,25,25]'::jsonb, 'before', '[50,25,25]'::jsonb))) = 1;
  assert private.market_record_points(jsonb_build_array(jsonb_build_object('id', f1, 'now', '[50.4,24.8,24.8]'::jsonb, 'before', '[50.4,24.8,24.8]'::jsonb))) = 0;
  assert private.market_record_points(jsonb_build_array(jsonb_build_object('id', f1, 'now', '[54,23,23]'::jsonb, 'before', '[50,25,25]'::jsonb))) = 0;
  assert private.market_record_points(jsonb_build_array(jsonb_build_object('id', f1, 'now', '[50,25,25]'::jsonb, 'before', '[54,23,23]'::jsonb))) = 0;

  -- Alerts: followed teams only, from the price when they were switched on, three a day, once per move.
  perform set_config('request.jwt.claims', json_build_object('sub', m[1])::text, true);
  insert into public.team_follows (user_id, sport, team_key, team_name) values (m[1], 'soccer', 'marula-stars', 'marula stars');
  perform public.market_save_alerts(true, 3, 'followed');
  j := public.market_my_alerts(); assert (j ->> 'enabled')::boolean and j ->> 'follows' = '1' and not (j ->> 'phone')::boolean, j::text;
  perform set_config('request.jwt.claims', json_build_object('sub', m[2])::text, true);
  perform public.market_save_alerts(true, 5, 'all');
  assert private.market_send_alerts() = 0;
  assert private.market_record_points(jsonb_build_array(jsonb_build_object('id', f1, 'now', '[54,23,23]'::jsonb, 'before', '[53,23.5,23.5]'::jsonb))) = 1;
  n := private.market_send_alerts(); assert n = 1, n::text;
  assert (select was || '>' || now from public.market_alerts_sent where user_id = m[1]) = '50.0>54.0';
  assert private.market_send_alerts() = 0, 'same move twice';
  assert private.market_record_points(jsonb_build_array(jsonb_build_object('id', f1, 'now', '[56,22,22]'::jsonb, 'before', '[56,22,22]'::jsonb))) = 1;
  -- 2 more points is not 3 for the first member; 6 since the start is enough for the second.
  n := private.market_send_alerts(); assert n = 1, n::text;
  assert exists (select 1 from public.market_alerts_sent where user_id = m[2] and was = 50 and now = 56);
  -- On a break: nothing goes out.
  update public.profiles set posting_paused_until = now() + interval '1 day' where id = m[1];
  assert private.market_record_points(jsonb_build_array(jsonb_build_object('id', f1, 'now', '[60,20,20]'::jsonb, 'before', '[60,20,20]'::jsonb))) = 1;
  n := private.market_send_alerts(); assert n = 0, n::text;
  update public.profiles set posting_paused_until = null where id = m[1];
  n := private.market_send_alerts(); assert n = 1, n::text;

  -- Market Moves for members: series, Puntr's chances, and who picked.
  insert into public.predictions (user_id, fixture_id, market, selection, odds, odds_source) values
    (m[1], f1, '1X2', 'home', 2.0, 'market'), (ai, f1, '1X2', 'away', 4.0, 'market');
  j := public.market_moves(); assert jsonb_array_length(j) = 1 and jsonb_array_length(j -> 0 -> 'series') = 4, j::text;
  assert j -> 0 -> 'crowd' = '{"home":1,"draw":0,"away":1,"members":1,"ai":1}' and (j #>> '{0,own,0}')::numeric = 45.5, j::text;

  -- Beat the market: nothing counts before it opens; then the change to the last price in the hour before kick-off.
  assert private.market_score_calls() = 0;
  perform set_config('request.jwt.claims', json_build_object('sub', ad)::text, true);
  perform public.admin_set_market_feature('beat_market', 'on');
  update public.app_settings set value = (now() - interval '10 days')::text where key = 'beat_market_since';
  for i in 1..5 loop
    fx := ('00000000-0000-0000-0000-0000000001f' || i)::uuid;
    insert into public.fixtures (id, competition, home, away, kickoff_at, status) values (fx, 'Premier League', 'H' || i, 'A' || i, now() - interval '1 hour', 'live');
    insert into public.fixture_odds (fixture_id, own_prices, market_prices, market_covers, market_at)
      values (fx, '{"1X2:home":3.0,"1X2:draw":3.0,"1X2:away":3.1}', '{"1X2:home":1.90,"1X2:draw":4.2,"1X2:away":4.2}', '{1X2,DC}', now() - interval '70 minutes');
    insert into public.predictions (user_id, fixture_id, market, selection, odds, odds_source, created_at)
      select m[g], fx, '1X2', 'home', 2.0, 'market', now() - interval '30 hours' from generate_series(1, case when i = 5 then 4 else 5 end) g;
    insert into public.predictions (user_id, fixture_id, market, selection, odds, odds_source, created_at) values
      (m[6], fx, '1X2', 'home', 2.1, 'puntr', now() - interval '3 hours'), (ai, fx, '1X2', 'away', 4.0, 'market', now() - interval '3 hours');
  end loop;
  n := private.market_score_calls(); assert n = 29, n::text; assert private.market_score_calls() = 0;
  assert (select points from public.market_calls where user_id = m[1] limit 1) = 2.6;
  perform set_config('request.jwt.claims', json_build_object('sub', m[1])::text, true);
  j := public.market_board(); assert j ->> 'qualified' = '4' and j -> 'members' = '[]' and jsonb_array_length(j -> 'ai') = 1 and j #>> '{me,rank}' is null, j::text;
  insert into public.predictions (user_id, fixture_id, market, selection, odds, odds_source, created_at) values (m[5], fx, 'DC', '1X', 1.3, 'market', now() - interval '3 hours');
  update public.fixture_odds set market_prices = market_prices || '{"DC:1X":1.25}' where fixture_id = fx;
  assert private.market_score_calls() = 1;
  j := public.market_board(); assert jsonb_array_length(j -> 'members') = 5 and j #>> '{me,average}' = '2.6' and j #>> '{me,ahead}' = '5', j::text;
  j := public.market_my_calls(); assert jsonb_array_length(j -> 'latest') = 5 and jsonb_array_length(j -> 'breakdown') = 2, j::text;
  -- Paid parts, once switched on.
  update public.app_settings set value = 'true' where key = 'market_pro_required';
  j := public.market_my_calls(); assert j -> 'breakdown' = 'null' and not (j ->> 'allowed')::boolean, j::text;
  begin perform public.market_save_alerts(true, 3, 'all'); raise exception 'free'; exception when others then assert sqlerrm = 'pro_required', sqlerrm; end;
  perform public.market_save_alerts(false, 3, 'all');
  update public.app_settings set value = 'false' where key = 'market_pro_required';
  -- A postponed match drops off the board.
  update public.fixtures set status = 'postponed' where id = fx;
  assert (public.market_board() -> 'me' ->> 'calls') = '4';
  update public.fixtures set status = 'live' where id = fx;

  -- The week: Tuesday to Monday, frozen once, five matches or no story.
  assert private.market_week_start('2026-12-29 10:00+02') = '2026-12-29' and private.market_week_start('2027-01-04 23:59+02') = '2026-12-29'
     and private.market_week_start('2027-01-05 00:00+02') = '2027-01-05';
  wk := private.market_week_start(now()) - 7;
  begin perform public.market_close_week(wk + 1); raise exception 'day'; exception when others then assert sqlerrm = 'invalid_week', sqlerrm; end;
  begin perform public.market_close_week(wk + 7); raise exception 'running'; exception when others then assert sqlerrm = 'invalid_week', sqlerrm; end;
  assert public.market_close_week(wk) is null;
  update public.fixtures set kickoff_at = wk::timestamp at time zone 'Africa/Johannesburg' + interval '2 days', status = 'finished',
    home_score = case when home in ('H1', 'H2', 'H3') then 2 else 0 end, away_score = 1 where home like 'H_';
  update public.fixture_odds o set market_at = f.kickoff_at - interval '10 minutes' from public.fixtures f where f.id = o.fixture_id and f.status = 'finished';
  alter table public.predictions disable trigger user;
  update public.predictions p set created_at = f.kickoff_at - interval '1 day' from public.fixtures f where f.id = p.fixture_id and f.status = 'finished';
  j := public.market_close_week(wk);
  assert j ->> 'matches' = '5' and j ->> 'market' = '3' and j ->> 'community' = '3' and j ->> 'model' = '0', (j - 'rows')::text;
  perform set_config('request.jwt.claims', json_build_object('sub', ad)::text, true);
  perform public.admin_set_market_feature('market_week', 'on');
  perform public.admin_set_market_options(false, '  Acme  ');
  perform set_config('request.jwt.claims', json_build_object('sub', m[1])::text, true);
  assert public.market_my_week(wk) = '{"picks":5,"right":3,"market":3}';
  j := public.market_week(); assert j ->> 'number' = '1' and j -> 'so_far' = 'null', (j - 'week')::text;
  assert public.market_features() ->> 'sponsor' = 'Acme';

  -- Leaving Puntr removes the member's rows; the export carries them until then.
  j := public.export_my_data(); assert jsonb_array_length(j #> '{market_features,beat_the_market}') = 5, j::text;
  update public.profiles set display_name = 'Deleted user' where id = m[1];
  assert not exists (select 1 from public.market_calls where user_id = m[1]) and not exists (select 1 from public.market_alert_settings where user_id = m[1]);
  perform set_config('request.jwt.claims', json_build_object('sub', ad)::text, true);
  j := public.admin_market_features(); assert j #>> '{states,market_week}' = 'on' and j ->> 'weeks' = '1', j::text;

  -- History for matches priced before this shipped: hourly, the first reading only confirms, small wobbles are left out.
  insert into public.fixtures (id, competition, home, away, kickoff_at) values (f3, 'Serie A', 'Kloof Athletic', 'Baobab', now() + interval '4 days');
  insert into public.fixture_odds (fixture_id, market_covers, market_at) values (f3, '{1X2}', now());
  insert into public.pfie_market_events (id, fixture_id) values (-1, f3);
  insert into public.pfie_markets (id, event_id, selection_key) values (-1, -1, 'home'), (-2, -1, 'draw'), (-3, -1, 'away');
  insert into public.pfie_market_outcomes (id, market_id) values (-1, -1), (-2, -2), (-3, -3);
  insert into public.pfie_market_observations (market_outcome_id, best_bid_price, best_ask_price, observed_at)
    select -k, c - 0.01, c + 0.01, date_trunc('hour', now()) - make_interval(hours => 10 - h)
    from (values (1, 0.50, 0.25), (2, 0.50, 0.25), (3, 0.502, 0.249), (4, 0.54, 0.23), (5, 0.54, 0.23), (6, 0.50, 0.25)) v(h, a, b)
    cross join lateral (values (1, a), (2, b), (3, b)) z(k, c);
  assert private.market_backfill_points() = 2 and private.market_backfill_points() = 0;
  assert (select array_agg(home order by at) from public.market_price_points where fixture_id = f3) = '{50.0,54.0}';
  raise notice 'MARKET_FEATURES_TESTS_PASSED';
end $$;
rollback;
