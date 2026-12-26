-- Local throwaway database only: run this file on an empty database, with the migration's path as :migration.
--   psql -v migration=supabase/migrations/20261226214500_market_price_repeats.sql -f supabase/tests/market_price_repeats.sql
-- Passes when it ends with MARKET_PRICE_REPEATS_TESTS_PASSED.
\set ON_ERROR_STOP on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I', r); end if; end loop; end $$;
create schema private;
create table public.pfie_market_observations(
  id bigint generated always as identity primary key, market_outcome_id uuid not null, source_timestamp timestamptz not null,
  observed_at timestamptz not null default now(), book_hash text, best_bid_price numeric(12,8), best_bid_size numeric(20,6),
  best_ask_price numeric(12,8), best_ask_size numeric(20,6), midpoint_price numeric(12,8), spread numeric(12,8),
  last_trade_price numeric(12,8), volume_24h numeric(20,6), liquidity numeric(20,6), selected_price numeric(12,8),
  selected_price_basis text not null default 'midpoint',
  decimal_equivalent numeric(12,4) generated always as (case when selected_price > 0 then round(1 / selected_price, 4) else null end) stored,
  is_eligible boolean not null default false, ineligible_reason text,
  constraint pfie_market_observation_dedupe unique (market_outcome_id, source_timestamp, book_hash));
\i :migration
\i :migration
create function ok(b boolean, m text) returns void language plpgsql as $$begin if b is not true then raise exception 'FAILED: %', m; end if; end$$;
-- The same upsert the app sends: a batch of outcomes, a minute after the start of the test.
create function rd(p_min int, p_hash text, p_bid numeric, p_ask numeric, p_size numeric default 10, p_trade numeric default 0.5, p_ok boolean default true)
returns void language sql as $$
  insert into public.pfie_market_observations(market_outcome_id, source_timestamp, observed_at, book_hash, best_bid_price, best_bid_size,
    best_ask_price, best_ask_size, midpoint_price, spread, last_trade_price, volume_24h, liquidity, selected_price, is_eligible, ineligible_reason)
  select o, timestamptz '2027-01-01' + make_interval(mins => p_min), timestamptz '2027-01-01' + make_interval(mins => p_min, secs => 5), p_hash,
    p_bid, p_size, p_ask, p_size, (p_bid + p_ask) / 2, p_ask - p_bid, p_trade, p_size, p_size, (p_bid + p_ask) / 2, p_ok, case when p_ok then null else 'thin' end
  from unnest(array['00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002']::uuid[]) o
  on conflict (market_outcome_id, source_timestamp, book_hash) do update set observed_at = excluded.observed_at;
$$;
create function n() returns bigint language sql as $$select count(*) from public.pfie_market_observations where market_outcome_id = '00000000-0000-0000-0000-000000000001'$$;

-- Until 30 December every reading is a row of its own.
select ok((select pg_get_triggerdef(oid) from pg_trigger where tgname = 'market_observation_repeat') like '%2026-12-2%22:00%'
       or (select pg_get_triggerdef(oid) from pg_trigger where tgname = 'market_observation_repeat') like '%2026-12-30%', 'start date');
select case when now() < timestamptz '2026-12-30 00:00+02' then 1 else 0 end as early \gset
\if :early
select rd(-20, 'x', 0.4, 0.5); select rd(-10, 'y', 0.4, 0.5);
select ok(n() = 2, 'no change before the start');
truncate public.pfie_market_observations;
\endif
-- From here on as after the start.
drop trigger market_observation_repeat on public.pfie_market_observations;
create trigger market_observation_repeat before insert on public.pfie_market_observations for each row execute function private.market_observation_repeat();

select rd(0, 'a', 0.4, 0.5); select ok(n() = 1, 'first reading');
select rd(15, 'b', 0.4, 0.5, 99); select ok(n() = 1, 'repeat takes no row');
select ok((select source_timestamp = '2027-01-01 00:15' and observed_at = '2027-01-01 00:15:05' and book_hash = 'b' and best_bid_size = 99
           and volume_24h = 99 and decimal_equivalent = 2.2222 from public.pfie_market_observations where market_outcome_id = '00000000-0000-0000-0000-000000000001'), 'newest row is current');
select rd(15, 'b', 0.4, 0.5, 99); select ok(n() = 1, 'the same book twice');
select rd(30, 'c', 0.41, 0.5); select ok(n() = 2, 'bid change');
select rd(45, 'd', 0.41, 0.52); select ok(n() = 3, 'ask change');
select rd(60, 'e', 0.41, 0.52, 10, 0.51); select ok(n() = 4, 'last trade change');
select rd(75, 'f', 0.41, 0.52, 10, 0.51, false); select ok(n() = 5, 'eligibility change');
select rd(90, 'g', null, null, 10, null, false); select ok(n() = 6, 'no price');
select rd(105, 'h', null, null, 10, null, false); select ok(n() = 6, 'still no price');
select rd(120, 'i', 0.4, 0.5); select ok(n() = 7, 'back to an earlier price is a change');
select rd(100, 'j', 0.4, 0.5); select ok(n() = 8, 'a late, older reading is kept as before');
select ok((select max(source_timestamp) from public.pfie_market_observations) = '2027-01-01 02:00', 'newest time never goes back');
select ok((select count(*) from public.pfie_market_observations where market_outcome_id = '00000000-0000-0000-0000-000000000002') = 8, 'each outcome on its own');
select 'MARKET_PRICE_REPEATS_TESTS_PASSED';
