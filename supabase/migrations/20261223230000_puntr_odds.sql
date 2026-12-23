-- One odds system (owner, 23 Dec 2026). Puntr sets the odds of every football pick: Polymarket's price where it is
-- good enough, Puntr's own scoreline model everywhere else (always for the Betway Premiership). Members no longer type
-- odds. The one exception is a bookmaker slip photo that Puntr reads itself, within 15% above Puntr's price.
--
-- Also fixed here: `predictions.reference_odds` was empty on every pick (nothing filled `market_odds`), so the
-- Mini-League upset point (reference odds of 2.50 or more) was never given. It now holds Puntr's price.

-- 1. Prices ------------------------------------------------------------------------------------------------------
create table if not exists public.odds_ratings (
  id smallint primary key check (id = 1),
  ratings jsonb not null,
  computed_at timestamptz not null default now()
);
create table if not exists public.fixture_odds (
  fixture_id uuid primary key references public.fixtures(id) on delete cascade,
  teams text,
  -- Chance of each score, 0-0 to 10-10, home goals first: position = home * 11 + away + 1.
  own_grid double precision[] check (own_grid is null or cardinality(own_grid) = 121),
  own_prices jsonb,
  own_at timestamptz,
  home_goals numeric(5, 3),
  away_goals numeric(5, 3),
  sample numeric(7, 1),
  version text,
  market_grid double precision[] check (market_grid is null or cardinality(market_grid) = 121),
  market_prices jsonb,
  market_covers text[],
  market_at timestamptz
);
alter table public.odds_ratings enable row level security;
alter table public.fixture_odds enable row level security;
revoke all on public.odds_ratings, public.fixture_odds from public, anon, authenticated;
grant select, insert, update, delete on public.odds_ratings, public.fixture_odds to service_role;

-- The prices in force for a match right now. Polymarket's stop counting after two hours without a refresh.
create or replace function private.fixture_board(p_fixture_id uuid)
returns table (prices jsonb, grid double precision[], source text, covers text[], priced_at timestamptz, version text)
language sql stable security definer set search_path = public, pg_temp as $$
  select case when m.live then o.market_prices else o.own_prices end,
         case when m.live then o.market_grid else o.own_grid end,
         case when m.live then 'market' else 'puntr' end,
         case when m.live then o.market_covers else '{}'::text[] end,
         case when m.live then o.market_at else o.own_at end,
         o.version
  from public.fixture_odds o
  cross join lateral (select o.market_prices is not null and o.market_grid is not null
                             and o.market_at > clock_timestamp() - interval '2 hours' as live) m
  where o.fixture_id = p_fixture_id
    and (m.live or (o.own_prices is not null and o.own_at > clock_timestamp() - interval '8 days'));
$$;
revoke all on function private.fixture_board(uuid) from public, anon, authenticated;

-- What the site shows. Same source as the price a pick is locked at.
create or replace function private.fixture_prices(p_fixture_ids uuid[])
returns table (fixture_id uuid, prices jsonb, source text, covers text[], priced_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select f.id, b.prices, b.source, b.covers, b.priced_at
  from public.fixtures f cross join lateral private.fixture_board(f.id) b
  where cardinality(p_fixture_ids) <= 100 and f.id = any (p_fixture_ids)
    and f.status = 'scheduled' and f.kickoff_at > clock_timestamp();
$$;
create or replace function public.fixture_prices(p_fixture_ids uuid[])
returns table (fixture_id uuid, prices jsonb, source text, covers text[], priced_at timestamptz)
language sql stable set search_path = public, private, pg_temp as $$ select * from private.fixture_prices($1) $$;
revoke all on function private.fixture_prices(uuid[]), public.fixture_prices(uuid[]) from public;
grant execute on function private.fixture_prices(uuid[]), public.fixture_prices(uuid[]) to anon, authenticated, service_role;

-- Latest Polymarket quote per market, for the pricing job. The licence switch in pfie_market_providers still rules.
create or replace function public.odds_market_quotes(p_fixture_ids uuid[])
returns table (fixture_id uuid, selection_key text, bid numeric, bid_size numeric, ask numeric, ask_size numeric, observed_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select e.fixture_id, m.selection_key, o.best_bid_price, o.best_bid_size, o.best_ask_price, o.best_ask_size, o.observed_at
  from public.pfie_market_events e
  join public.pfie_market_providers p on p.provider_key = e.provider_key and p.enabled
   and p.data_rights_status = 'approved' and p.display_approved and p.storage_approved
  join public.pfie_markets m on m.event_id = e.id and m.status = 'active' and m.accepting_orders
   and m.selection_key in ('home', 'draw', 'away', 'btts', 'over_2_5')
  join public.pfie_market_outcomes x on x.market_id = m.id and x.outcome_key = 'yes'
  cross join lateral (
    select ob.* from public.pfie_market_observations ob where ob.market_outcome_id = x.id
     order by ob.source_timestamp desc, ob.observed_at desc, ob.id desc limit 1) o
  where e.fixture_id = any (p_fixture_ids) and e.is_active and not e.is_closed and not e.is_archived;
$$;
revoke all on function public.odds_market_quotes(uuid[]) from public, anon, authenticated;
grant execute on function public.odds_market_quotes(uuid[]) to service_role;

-- 2. Slip photos Puntr has read ------------------------------------------------------------------------------------
create table if not exists public.slip_readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  -- [{fixtureId, market, selection, odds}] exactly as read by the server. No image text and no personal details.
  legs jsonb not null check (jsonb_typeof(legs) = 'array'),
  content_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists slip_readings_user_idx on public.slip_readings(user_id, created_at desc);
create index if not exists slip_readings_hash_idx on public.slip_readings(content_hash);
alter table public.slip_readings enable row level security;
revoke all on public.slip_readings from public, anon, authenticated;
grant select, insert, delete on public.slip_readings to service_role;
alter table public.bet_slips add column if not exists reading_id uuid references public.slip_readings(id) on delete set null;
create unique index if not exists bet_slips_reading_once on public.bet_slips(reading_id) where published_at is not null;

-- 3. Picks ---------------------------------------------------------------------------------------------------------
-- Null for picks made before this change (the member typed the odds).
alter table public.predictions add column if not exists odds_source text
  check (odds_source is null or odds_source in ('market', 'puntr', 'slip'));

create or replace function public.predictions_reference_odds()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Puntr sets the odds, so there is nothing to verify; the reference is the price at the time of the pick.
  new.reference_odds := coalesce(new.reference_odds, new.odds);
  new.odds_unverified := false;
  return new;
end;
$$;

/* The one place a member's pick is written. p_slip_odds is only ever passed by publish_slip. */
create or replace function private.lock_prediction(
  p_fixture_id uuid, p_market text, p_selection text, p_line numeric, p_slip_odds numeric, p_confidence integer, p_reasoning text)
returns public.predictions language plpgsql security definer set search_path = public, pg_temp as $function$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_fix public.fixtures;
  v_board record;
  v_sel text;
  v_price numeric(6, 2);
  v_odds numeric(6, 2);
  v_source text;
  v_created timestamptz;
  v_prev text;
  v_hash text;
  v_day_start timestamptz;
  v_row public.predictions;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_profile from public.profiles where id = v_uid;
  if not found then raise exception 'no_profile' using errcode = 'P0001'; end if;
  if v_profile.is_banned then raise exception 'banned' using errcode = 'P0001'; end if;
  if not v_profile.is_18_attested then raise exception 'age_not_attested' using errcode = 'P0001'; end if;
  if v_profile.posting_paused_until is not null and v_profile.posting_paused_until > clock_timestamp() then
    raise exception 'posting_paused' using errcode = 'P0001';
  end if;

  select * into v_fix from public.fixtures where id = p_fixture_id;
  if not found then raise exception 'fixture_not_found' using errcode = 'P0001'; end if;
  if v_fix.status <> 'scheduled' then raise exception 'fixture_not_open' using errcode = 'P0001'; end if;
  if clock_timestamp() >= v_fix.kickoff_at then raise exception 'kickoff_passed' using errcode = 'P0001'; end if;

  if p_market is null or p_market not in ('1X2', 'OU25', 'BTTS', 'DC') then
    raise exception 'invalid_market' using errcode = 'P0001';
  end if;
  -- Other sports need their own prices before they can take picks.
  if v_fix.sport <> 'soccer' then raise exception 'invalid_market_for_sport' using errcode = 'P0001'; end if;
  v_sel := case when p_market = 'DC' then upper(btrim(p_selection)) else lower(btrim(p_selection)) end;
  if v_sel is null or not (
    (p_market = '1X2' and v_sel in ('home', 'draw', 'away'))
    or (p_market = 'OU25' and v_sel in ('over', 'under'))
    or (p_market = 'BTTS' and v_sel in ('yes', 'no'))
    or (p_market = 'DC' and v_sel in ('1X', 'X2', '12'))
  ) then
    raise exception 'invalid_selection' using errcode = 'P0001';
  end if;
  if p_line is not null then raise exception 'invalid_line' using errcode = 'P0001'; end if;
  if p_confidence is null or p_confidence < 1 or p_confidence > 5 then
    raise exception 'invalid_confidence' using errcode = 'P0001';
  end if;
  if p_reasoning is not null and char_length(p_reasoning) > 280 then
    raise exception 'reasoning_too_long' using errcode = 'P0001';
  end if;

  select * into v_board from private.fixture_board(p_fixture_id);
  v_price := (v_board.prices ->> (p_market || ':' || v_sel))::numeric;
  if v_price is null then raise exception 'no_price' using errcode = 'P0001'; end if;
  v_odds := v_price;
  v_source := case when p_market = any (v_board.covers) then 'market' else 'puntr' end;
  -- A verified slip price counts as it is, unless it is more than 15% above Puntr's price for the same outcome.
  if p_slip_odds is not null and p_slip_odds between 1.01 and round(v_price * 1.15, 2) and p_slip_odds <= 50 then
    v_odds := round(p_slip_odds, 2);
    v_source := 'slip';
  end if;

  perform pg_advisory_xact_lock(7001002);
  v_day_start := date_trunc('day', clock_timestamp() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
  if (select count(*) from public.predictions where user_id = v_uid and created_at >= v_day_start) >= 30 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;

  select hash into v_prev from public.predictions order by seq desc limit 1;
  v_prev := coalesce(v_prev, repeat('0', 64));
  v_created := clock_timestamp();
  v_hash := encode(sha256(convert_to(
    v_prev || v_uid::text || p_fixture_id::text || p_market || v_sel || '' || v_odds::text
      || to_char(v_created at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'UTF8')), 'hex');
  insert into public.predictions
    (user_id, fixture_id, market, selection, line, odds, confidence, reasoning, created_at, prev_hash, hash, reference_odds, odds_source)
  values
    (v_uid, p_fixture_id, p_market, v_sel, null, v_odds, p_confidence::smallint, p_reasoning, v_created, v_prev, v_hash, v_price, v_source)
  returning * into v_row;
  insert into public.chain_heads (day, last_prediction_id, hash, pick_count)
  values ((v_created at time zone 'Africa/Johannesburg')::date, v_row.id, v_hash, 1)
  on conflict (day) do update
    set last_prediction_id = excluded.last_prediction_id, hash = excluded.hash,
        pick_count = public.chain_heads.pick_count + 1;
  return v_row;
end;
$function$;
revoke all on function private.lock_prediction(uuid, text, text, numeric, numeric, integer, text) from public, anon, authenticated;

-- p_odds stays in the signature so open tabs keep working, and is ignored.
create or replace function private.create_prediction(
  p_fixture_id uuid, p_market text, p_selection text, p_line numeric, p_odds numeric, p_confidence integer, p_reasoning text)
returns public.predictions language sql security definer set search_path = public, pg_temp as $$
  select private.lock_prediction(p_fixture_id, p_market, p_selection, p_line, null, p_confidence, p_reasoning);
$$;

create or replace function private.publish_slip(p_slip uuid, p_confidence integer default 3)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $function$
declare
  v_uid uuid := auth.uid();
  v_slip public.bet_slips;
  v_leg public.bet_slip_legs;
  v_reading public.slip_readings;
  v_slip_odds numeric;
  v_pred public.predictions;
  v_picks integer := 0;
  v_tracked integer := 0;
  v_verified integer := 0;
  v_total numeric := 1;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_slip from public.bet_slips where id = p_slip and user_id = v_uid for update;
  if not found or v_slip.status <> 'draft' then raise exception 'slip_unavailable' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.bet_slip_legs where slip_id = p_slip) then
    raise exception 'slip_empty' using errcode = 'P0001';
  end if;
  if (select count(*) from public.bet_slips where user_id = v_uid and status = 'published'
      and published_at > now() - interval '1 day') >= 20 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;
  -- The reading must be this member's, recent, and not the same slip another member (or slip) already used.
  if v_slip.reading_id is not null then
    select * into v_reading from public.slip_readings r
     where r.id = v_slip.reading_id and r.user_id = v_uid and r.created_at > now() - interval '7 days'
       and not exists (select 1 from public.bet_slips b join public.slip_readings r2 on r2.id = b.reading_id
                        where b.published_at is not null and r2.content_hash = r.content_hash);
  end if;
  for v_leg in select * from public.bet_slip_legs where slip_id = p_slip order by position loop
    if v_leg.fixture_id is not null and v_leg.market is not null and v_leg.selection is not null then
      v_slip_odds := null;
      if v_reading.id is not null then
        select (l.value ->> 'odds')::numeric into v_slip_odds from jsonb_array_elements(v_reading.legs) l
         where l.value ->> 'fixtureId' = v_leg.fixture_id::text and l.value ->> 'market' = v_leg.market
           and l.value ->> 'selection' = v_leg.selection limit 1;
      end if;
      v_pred := private.lock_prediction(v_leg.fixture_id, v_leg.market, v_leg.selection, null, v_slip_odds,
                                        greatest(1, least(5, p_confidence)), 'From a betting slip');
      -- The slip shows the odds the pick was locked at, never a typed number.
      update public.bet_slip_legs set prediction_id = v_pred.id, odds = v_pred.odds where id = v_leg.id;
      v_picks := v_picks + 1;
      v_total := v_total * v_pred.odds;
      if v_pred.odds_source = 'slip' then v_verified := v_verified + 1; end if;
    else
      v_tracked := v_tracked + 1;
    end if;
  end loop;
  perform set_config('puntr.publishing', 'on', true);
  update public.bet_slips set status = 'published', published_at = now(),
    total_odds = case when v_tracked = 0 then least(round(v_total, 2), 1000000) end,
    potential_return = case when v_tracked = 0 and stake is not null then least(round(stake * v_total, 2), 9999999999) end
   where id = p_slip;
  perform set_config('puntr.publishing', '', true);
  return jsonb_build_object('picks', v_picks, 'tracked_only', v_tracked, 'verified', v_verified);
end;
$function$;

create or replace function public.publish_ai_pick(p_persona_key text, p_fixture_id uuid, p_market text, p_selection text, p_probability numeric)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $function$
declare
  v_uid uuid;
  v_fix public.fixtures;
  v_board record;
  v_odds numeric(6, 2);
  v_created timestamptz;
  v_prev text;
  v_hash text;
  v_id uuid;
  v_day timestamptz := date_trunc('day', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
begin
  if not public.setting_bool('ai_picks_enabled', false) then return null; end if;
  select sp.profile_id into v_uid from public.synthetic_personas sp
    join public.profiles p on p.id = sp.profile_id and p.is_ai_participant and not p.is_banned
   where sp.persona_key = p_persona_key and sp.active;
  if v_uid is null then raise exception 'ai_persona_not_provisioned'; end if;
  select * into v_fix from public.fixtures where id = p_fixture_id;
  if not found or v_fix.sport <> 'soccer' or v_fix.status <> 'scheduled' or v_fix.kickoff_at <= now() + interval '1 hour' then
    return null;
  end if;
  if not ((p_market = '1X2' and p_selection in ('home', 'draw', 'away'))
       or (p_market = 'OU25' and p_selection in ('over', 'under'))
       or (p_market = 'BTTS' and p_selection in ('yes', 'no'))) or p_probability is null or p_probability not between 0.55 and 0.9 then
    raise exception 'invalid_pick';
  end if;
  select * into v_board from private.fixture_board(p_fixture_id);
  v_odds := (v_board.prices ->> (p_market || ':' || p_selection))::numeric;
  if v_odds is null then return null; end if;

  perform pg_advisory_xact_lock(7001002);
  if exists (select 1 from public.predictions where user_id = v_uid and fixture_id = p_fixture_id) then return null; end if;
  if (select count(*) from public.predictions pr join public.profiles p on p.id = pr.user_id
       where p.is_ai_participant and pr.created_at >= v_day) >= public.setting_int('ai_pick_daily_cap', 12) then
    return null;
  end if;
  select hash into v_prev from public.predictions order by seq desc limit 1;
  v_prev := coalesce(v_prev, repeat('0', 64));
  v_created := clock_timestamp();
  v_hash := encode(sha256(convert_to(v_prev || v_uid::text || p_fixture_id::text || p_market || p_selection || ''
    || v_odds::text || to_char(v_created at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'UTF8')), 'hex');
  insert into public.predictions (user_id, fixture_id, market, selection, line, odds, confidence, reasoning, created_at, prev_hash, hash, reference_odds, odds_source)
  values (v_uid, p_fixture_id, p_market, p_selection, null, v_odds, least(5, greatest(1, round(p_probability * 5)))::smallint,
          'AI pick at Puntr''s odds for this match.', v_created, v_prev, v_hash, v_odds,
          case when p_market = any (v_board.covers) then 'market' else 'puntr' end)
  returning id into v_id;
  insert into public.chain_heads (day, last_prediction_id, hash, pick_count)
  values ((v_created at time zone 'Africa/Johannesburg')::date, v_id, v_hash, 1)
  on conflict (day) do update set last_prediction_id = excluded.last_prediction_id, hash = excluded.hash,
    pick_count = public.chain_heads.pick_count + 1;
  return v_id;
end;
$function$;

-- 4. Stacked Picks -------------------------------------------------------------------------------------------------
-- Priced from the same scoreline chances as single picks, so it works for every match Puntr has prices for, uses
-- Polymarket's view when there is one, and can never disagree with the single prices next to it.
create or replace function private.leg_hits(p_market text, p_selection text, h integer, a integer)
returns boolean language sql immutable set search_path = pg_catalog as $$
  select case p_market || ':' || p_selection
    when '1X2:home' then h > a when '1X2:draw' then h = a when '1X2:away' then h < a
    when 'BTTS:yes' then h > 0 and a > 0 when 'BTTS:no' then h = 0 or a = 0
    when 'OU25:over' then h + a >= 3 when 'OU25:under' then h + a <= 2
    else false end;
$$;
revoke all on function private.leg_hits(text, text, integer, integer) from public, anon, authenticated;

create or replace function public.compute_stacked_pick_price(p_fixture_id uuid, p_legs jsonb)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $function$
declare
  v_fixture public.fixtures;
  v_board record;
  v_legs jsonb;
  v_joint double precision;
  v_price numeric;
  v_home double precision;
  v_away double precision;
begin
  if p_legs is null or jsonb_typeof(p_legs) <> 'array' or jsonb_array_length(p_legs) not between 2 and 3 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_legs');
  end if;
  select * into v_fixture from public.fixtures where id = p_fixture_id;
  if not found or v_fixture.sport <> 'soccer' then
    return jsonb_build_object('ok', false, 'reason', 'fixture_unavailable');
  end if;
  if v_fixture.status <> 'scheduled' or v_fixture.kickoff_at <= clock_timestamp() then
    return jsonb_build_object('ok', false, 'reason', 'fixture_locked');
  end if;
  if exists (select 1 from jsonb_array_elements(p_legs) l
             where coalesce(upper(l.value ->> 'market') || ':' || lower(l.value ->> 'selection'), '') not in
               ('1X2:home', '1X2:draw', '1X2:away', 'BTTS:yes', 'BTTS:no', 'OU25:over', 'OU25:under')) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_selection');
  end if;
  if (select count(distinct upper(l.value ->> 'market')) from jsonb_array_elements(p_legs) l) <> jsonb_array_length(p_legs) then
    return jsonb_build_object('ok', false, 'reason', 'duplicate_market');
  end if;

  select * into v_board from private.fixture_board(p_fixture_id);
  if v_board.grid is null then return jsonb_build_object('ok', false, 'reason', 'model_unavailable'); end if;

  -- Every part must come in at the same final score, so the chance is a sum over scores, not a product of prices.
  select coalesce(sum(g.p) filter (where not exists (
           select 1 from jsonb_array_elements(p_legs) l
            where not private.leg_hits(upper(l.value ->> 'market'), lower(l.value ->> 'selection'), g.h, g.a))), 0)
         / sum(g.p),
         sum(g.p * g.h) / sum(g.p), sum(g.p * g.a) / sum(g.p)
    into v_joint, v_home, v_away
  from (select p, ((n - 1) / 11)::integer as h, ((n - 1) % 11)::integer as a
        from unnest(v_board.grid) with ordinality u(p, n)) g;
  if v_joint is null or v_joint <= 0 then
    return jsonb_build_object('ok', false, 'reason', 'combination_not_priced');
  end if;
  v_price := round((1 / v_joint)::numeric, 2);
  if v_price < 1.01 or v_price > 1000 or v_joint >= 1 then
    return jsonb_build_object('ok', false, 'reason', 'combination_out_of_range');
  end if;

  select jsonb_agg(jsonb_build_object(
      'market', upper(l.value ->> 'market'), 'selection', lower(l.value ->> 'selection'),
      'decimalOdds', (v_board.prices ->> (upper(l.value ->> 'market') || ':' || lower(l.value ->> 'selection')))::numeric,
      'impliedProbability', round(1 / (v_board.prices ->> (upper(l.value ->> 'market') || ':' || lower(l.value ->> 'selection')))::numeric, 4))
      order by array_position(array['1X2', 'BTTS', 'OU25'], upper(l.value ->> 'market')))
    into v_legs from jsonb_array_elements(p_legs) l;

  return jsonb_build_object(
    'ok', true, 'fixtureId', p_fixture_id, 'modelVersion', coalesce(v_board.version, 'puntr-odds-1'),
    'modelPredictedAt', v_board.priced_at,
    'expectedGoals', jsonb_build_object('home', round(v_home::numeric, 2), 'away', round(v_away::numeric, 2)),
    'impliedProbability', round(v_joint::numeric, 10), 'decimalOdds', v_price, 'legs', v_legs,
    'source', v_board.source, 'pricingMethod', 'puntr_joint_scoreline_probability');
end;
$function$;
revoke all on function public.compute_stacked_pick_price(uuid, jsonb) from public, anon, authenticated;

-- Legs are stored in one order with only market and selection, so the same combination cannot be locked twice.
do $$
declare v_def text := pg_get_functiondef('public.create_stacked_pick(uuid, jsonb)'::regprocedure);
begin
  if position('v_price -> ''legs''' in v_def) > 0 then return; end if;
  if position('v_uid, p_fixture_id, p_legs,' in v_def) = 0 then
    raise exception 'create_stacked_pick: expected insert not found';
  end if;
  v_def := replace(v_def, 'v_uid, p_fixture_id, p_legs,',
    'v_uid, p_fixture_id,
    (select jsonb_agg(jsonb_build_object(''market'', l.value -> ''market'', ''selection'', l.value -> ''selection'') order by l.ordinality)
       from jsonb_array_elements(v_price -> ''legs'') with ordinality l),');
  execute v_def;
end $$;

-- 5. Jobs ----------------------------------------------------------------------------------------------------------
-- Four minutes after each Polymarket read. Market price history is kept for three days (it grew by 15,000 rows a day).
select cron.unschedule(jobid) from cron.job where jobname in ('price-fixtures', 'market-observations-purge');
select cron.schedule('price-fixtures', '4,19,34,49 * * * *', $$select public.invoke_cron('/api/cron/price-fixtures', 60000)$$);
select cron.schedule('market-observations-purge', '40 1 * * *',
  $$delete from public.pfie_market_observations where observed_at < now() - interval '3 days'$$);
