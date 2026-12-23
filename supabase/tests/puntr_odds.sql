-- Rolls back. Passes when it ends with PUNTR_ODDS_TESTS_PASSED. Runs on a scratch database: member ...0a, AI member
-- ...0b, fixture ...f1 with own and market prices, ...f2 with own prices only, ...f3 without prices.
begin;
do $$
declare
  me uuid := '00000000-0000-0000-0000-00000000000a'; f1 uuid := '00000000-0000-0000-0000-0000000000f1';
  f2 uuid := '00000000-0000-0000-0000-0000000000f2'; f3 uuid := '00000000-0000-0000-0000-0000000000f3';
  p public.predictions; b record; q jsonb; q2 jsonb; s public.stacked_picks; r uuid; sl uuid; j jsonb; x numeric; y numeric; n int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', me)::text, true);
  -- A typed price is ignored: the pick gets Puntr's.
  select * into b from private.fixture_board(f1); assert b.source = 'market';
  p := private.create_prediction(f1, '1X2', 'home', null, 49.99, 3, null);
  assert p.odds = (b.prices ->> '1X2:home')::numeric and p.odds < 10, p.odds::text;
  assert p.odds_source = 'market' and p.reference_odds = p.odds and not p.odds_unverified;
  p := private.create_prediction(f1, 'DC', '1x', null, null, 3, null); assert p.selection = '1X' and p.odds_source = 'market';
  -- The Premiership uses Puntr's own prices.
  p := private.create_prediction(f2, '1X2', 'home', null, 9, 3, null);
  assert p.odds_source = 'puntr' and p.odds < 4;
  begin p := private.create_prediction(f3, '1X2', 'home', null, 2, 3, null); raise exception 'priced'; exception when others then assert sqlerrm = 'no_price', sqlerrm; end;
  begin p := private.create_prediction(f1, 'OU25', null, null, 2, 3, null); raise exception 'null'; exception when others then assert sqlerrm = 'invalid_selection', sqlerrm; end;
  -- Stale market prices give way to Puntr's.
  update public.fixture_odds set market_at = now() - interval '3 hours' where fixture_id = f1;
  assert (select source from private.fixture_board(f1)) = 'puntr';
  update public.fixture_odds set market_at = now() where fixture_id = f1;
  -- Stacked: works for both sources, always at least as long as its longest part, never the plain product.
  q := public.compute_stacked_pick_price(f1, '[{"market":"OU25","selection":"over"},{"market":"1X2","selection":"away"},{"market":"BTTS","selection":"yes"}]');
  assert (q ->> 'ok')::boolean and q ->> 'source' = 'market', q::text;
  select max((l ->> 'decimalOdds')::numeric), round(exp(sum(ln((l ->> 'decimalOdds')::numeric))), 2) into x, y from (select value l from jsonb_array_elements(q -> 'legs')) z;
  assert (q ->> 'decimalOdds')::numeric >= x and (q ->> 'decimalOdds')::numeric <> y;
  raise notice 'stacked % (longest part %, plain product %)', q ->> 'decimalOdds', x, y;
  assert (public.compute_stacked_pick_price(f2, '[{"market":"1X2","selection":"home"},{"market":"OU25","selection":"under"}]') ->> 'source') = 'puntr';
  assert public.compute_stacked_pick_price(f3, '[{"market":"1X2","selection":"home"},{"market":"OU25","selection":"under"}]') ->> 'reason' = 'model_unavailable';
  assert public.compute_stacked_pick_price(f1, '[{"market":"1X2","selection":"home"},{"market":"1X2","selection":"away"}]') ->> 'reason' = 'duplicate_market';
  assert public.compute_stacked_pick_price(f1, '[{"market":"1X2","selection":"home"},{"market":"OU25","selection":null}]') ->> 'reason' = 'invalid_selection';
  s := public.create_stacked_pick(f1, '[{"market":"OU25","selection":"over"},{"market":"1X2","selection":"away"}]');
  assert s.legs = '[{"market":"1X2","selection":"away"},{"market":"OU25","selection":"over"}]'::jsonb, s.legs::text;
  begin s := public.create_stacked_pick(f1, '[{"market":"1X2","selection":"away","x":1},{"market":"OU25","selection":"over"}]'); raise exception 'twice';
  exception when others then assert sqlerrm = 'duplicate_stacked_pick', sqlerrm; end;
  -- Slips. Over 2.5 on f1 read from a photo at 10% above Puntr's price counts; the edited leg and an inflated one do not.
  select * into b from private.fixture_board(f1); x := round((b.prices ->> 'OU25:over')::numeric * 1.1, 2);
  insert into public.slip_readings(user_id, legs, content_hash) values (me, jsonb_build_array(
    jsonb_build_object('fixtureId', f1, 'market', 'OU25', 'selection', 'over', 'odds', x),
    jsonb_build_object('fixtureId', f2, 'market', 'OU25', 'selection', 'over', 'odds', 30)), 'h1') returning id into r;
  insert into public.bet_slips(user_id, stake, reading_id) values (me, 10, r) returning id into sl;
  insert into public.bet_slip_legs(slip_id, position, fixture_id, market, selection, odds) values (sl, 1, f1, 'OU25', 'over', 49), (sl, 2, f2, 'OU25', 'over', 30), (sl, 3, f2, 'BTTS', 'yes', 40);
  j := private.publish_slip(sl); assert j = '{"picks":3,"tracked_only":0,"verified":1}'::jsonb, j::text;
  assert (select odds = x and odds_source = 'slip' and reference_odds < odds from public.predictions where fixture_id = f1 and market = 'OU25');
  assert (select odds < 5 and odds_source = 'puntr' from public.predictions where fixture_id = f2 and market = 'OU25');
  assert (select odds < 5 from public.bet_slip_legs where slip_id = sl and position = 3);
  assert (select total_odds < 40 and abs(potential_return - 10 * total_odds) < 0.1 from public.bet_slips where id = sl);
  -- AI picks use the same prices.
  assert public.publish_ai_pick('p1', f1, '1X2', 'away', 0.6) is not null;
  assert (select odds = (b.prices ->> '1X2:away')::numeric from public.predictions where user_id = '00000000-0000-0000-0000-00000000000b');
  select count(*) into n from public.fixture_prices(array[f1, f2, f3]); assert n = 2;
  raise notice 'PUNTR_ODDS_TESTS_PASSED';
end $$;
rollback;
