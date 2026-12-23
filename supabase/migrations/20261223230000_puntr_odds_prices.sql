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

-- 5. Jobs ----------------------------------------------------------------------------------------------------------
-- Four minutes after each Polymarket read.
select cron.unschedule(jobid) from cron.job where jobname = 'price-fixtures';
select cron.schedule('price-fixtures', '4,19,34,49 * * * *', $$select public.invoke_cron('/api/cron/price-fixtures', 60000)$$);
