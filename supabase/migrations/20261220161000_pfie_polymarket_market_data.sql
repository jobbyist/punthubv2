-- PFIE Polymarket market-data schema.
-- Deliberately separate from public.market_odds: that table is bookmaker reference odds
-- with licence, member pick-validation and settlement semantics. Prediction-market prices
-- are a distinct source class and must never enter that pipeline.
-- Provider remains disabled until the owner/legal review approves all data-use rights.

create table if not exists public.pfie_market_providers (
  provider_key text primary key,
  display_name text not null,
  gamma_api_url text,
  clob_api_url text,
  enabled boolean not null default false,
  data_rights_status text not null default 'pending'
    check (data_rights_status in ('pending', 'approved', 'denied')),
  rights_evidence_url text,
  rights_reviewed_at timestamptz,
  rights_reviewed_by uuid references auth.users(id) on delete set null,
  collection_approved boolean not null default false,
  storage_approved boolean not null default false,
  display_approved boolean not null default false,
  attribution_approved boolean not null default false,
  retention_approved boolean not null default false,
  redistribution_approved boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pfie_market_provider_enable_requires_approval check (
    not enabled or (
      data_rights_status = 'approved'
      and rights_evidence_url is not null
      and rights_reviewed_at is not null
      and rights_reviewed_by is not null
      and collection_approved
      and storage_approved
      and display_approved
      and attribution_approved
      and retention_approved
      and redistribution_approved
    )
  )
);

insert into public.pfie_market_providers (
  provider_key, display_name, gamma_api_url, clob_api_url, enabled, notes
) values (
  'polymarket',
  'Polymarket',
  'https://gamma-api.polymarket.com',
  'https://clob.polymarket.com',
  false,
  'Public market-data integration. Disabled pending documented review of collection, storage, display, attribution, retention and redistribution rights. No trading, wallet or order-placement integration.'
) on conflict (provider_key) do nothing;

create table if not exists public.pfie_market_events (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null references public.pfie_market_providers(provider_key),
  provider_event_id text not null,
  slug text,
  event_name text not null,
  competition_key text not null,
  fixture_id uuid references public.fixtures(id) on delete set null,
  starts_at timestamptz,
  is_active boolean not null default true,
  is_closed boolean not null default false,
  is_archived boolean not null default false,
  source_updated_at timestamptz,
  last_seen_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pfie_market_event_provider_external_id unique (provider_key, provider_event_id),
  constraint pfie_market_event_metadata_size check (octet_length(metadata::text) <= 65536),
  constraint pfie_market_event_competition_allowlist check (
    lower(competition_key) in (
      'epl', 'ucl', 'uel', 'uecl', 'laliga', 'seriea', 'bundesliga', 'ligue1',
      'championship', 'league-one', 'league-two', 'eredivisie', 'primeira',
      'saudi-pro', 'scottish-prem', 'super-lig', 'belgian-pro', 'facup',
      'eflcup', 'copa-del-rey', 'coppa-italia', 'dfb-pokal', 'coupe-de-france',
      'afcon', 'caf-cl', 'caf-cc', 'wcq-caf'
    )
  ),
  constraint pfie_market_event_not_psl check (
    lower(competition_key) !~ '(^|[^a-z])(psl|betway[-_ ]premiership|premier[-_ ]soccer[-_ ]league)([^a-z]|$)'
  )
);

create unique index if not exists pfie_market_event_fixture_provider_uidx
  on public.pfie_market_events(provider_key, fixture_id)
  where fixture_id is not null;
create index if not exists pfie_market_events_competition_start_idx
  on public.pfie_market_events(competition_key, starts_at)
  where is_active and not is_closed and not is_archived;
create index if not exists pfie_market_events_fixture_idx
  on public.pfie_market_events(fixture_id)
  where fixture_id is not null;

create or replace function public.pfie_guard_polymarket_event_fixture()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $function$
declare
  v_sport text;
  v_competition text;
begin
  if new.provider_key <> 'polymarket' then
    return new;
  end if;

  if lower(new.competition_key) ~ '(^|[^a-z])(psl|betway[-_ ]premiership|premier[-_ ]soccer[-_ ]league)([^a-z]|$)' then
    raise exception 'Polymarket is not an eligible source for the Betway Premiership / PSL';
  end if;

  if new.fixture_id is not null then
    select sport, competition into v_sport, v_competition
    from public.fixtures where id = new.fixture_id;

    if not found then
      raise exception 'Polymarket event fixture does not exist';
    end if;
    if v_sport <> 'soccer' then
      raise exception 'Polymarket PFIE market data is restricted to football fixtures';
    end if;
    if lower(v_competition) ~ '(^|[^a-z])(psl|betway[-_ ]premiership|premier[-_ ]soccer[-_ ]league)([^a-z]|$)' then
      raise exception 'Polymarket is not an eligible source for the Betway Premiership / PSL';
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists pfie_guard_polymarket_event_fixture on public.pfie_market_events;
create trigger pfie_guard_polymarket_event_fixture
before insert or update of provider_key, competition_key, fixture_id
on public.pfie_market_events
for each row execute function public.pfie_guard_polymarket_event_fixture();

create table if not exists public.pfie_markets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.pfie_market_events(id) on delete cascade,
  provider_market_id text not null,
  condition_id text not null,
  slug text,
  question text not null,
  market_type text not null
    check (market_type in ('match_result', 'both_teams_to_score', 'total_goals', 'other')),
  selection_key text not null
    check (selection_key ~ '^[a-z0-9][a-z0-9_]{0,63}$'),
  market_version text not null
    check (market_version in ('v1', 'v2')),
  status text not null default 'active'
    check (status in ('active', 'suspended', 'closed', 'archived', 'resolved')),
  accepting_orders boolean not null default false,
  enable_order_book boolean not null default false,
  volume_24h numeric(20, 6) check (volume_24h is null or volume_24h >= 0),
  liquidity numeric(20, 6) check (liquidity is null or liquidity >= 0),
  source_updated_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pfie_markets_provider_market_uidx unique (event_id, provider_market_id),
  constraint pfie_markets_condition_uidx unique (condition_id),
  constraint pfie_markets_metadata_size check (octet_length(metadata::text) <= 65536)
);

create index if not exists pfie_markets_event_type_selection_idx
  on public.pfie_markets(event_id, market_type, selection_key);
create index if not exists pfie_markets_condition_idx
  on public.pfie_markets(condition_id);

create table if not exists public.pfie_market_outcomes (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references public.pfie_markets(id) on delete cascade,
  outcome_key text not null check (outcome_key in ('yes', 'no')),
  outcome_label text not null,
  asset_id text not null,
  asset_id_kind text not null check (asset_id_kind in ('token_id', 'position_id')),
  provider_index smallint not null check (provider_index in (0, 1)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pfie_market_outcome_key_uidx unique (market_id, outcome_key),
  constraint pfie_market_outcome_index_matches_key check (
    (outcome_key = 'yes' and provider_index = 0)
    or (outcome_key = 'no' and provider_index = 1)
  ),
  constraint pfie_market_outcome_asset_uidx unique (asset_id),
  constraint pfie_market_outcome_index_uidx unique (market_id, provider_index)
);

create index if not exists pfie_market_outcomes_asset_idx
  on public.pfie_market_outcomes(asset_id);

create table if not exists public.pfie_market_observations (
  id bigint generated always as identity primary key,
  market_outcome_id uuid not null references public.pfie_market_outcomes(id) on delete cascade,
  source_timestamp timestamptz not null,
  observed_at timestamptz not null default now(),
  book_hash text,
  best_bid_price numeric(12, 8),
  best_bid_size numeric(20, 6),
  best_ask_price numeric(12, 8),
  best_ask_size numeric(20, 6),
  midpoint_price numeric(12, 8),
  spread numeric(12, 8),
  last_trade_price numeric(12, 8),
  volume_24h numeric(20, 6),
  liquidity numeric(20, 6),
  selected_price numeric(12, 8),
  selected_price_basis text not null default 'midpoint'
    check (selected_price_basis = 'midpoint'),
  decimal_equivalent numeric(12, 4)
    generated always as (
      case when selected_price > 0 then round(1 / selected_price, 4) else null end
    ) stored,
  is_eligible boolean not null default false,
  ineligible_reason text,
  constraint pfie_market_observation_price_bounds check (
    (best_bid_price is null or best_bid_price between 0 and 1)
    and (best_ask_price is null or best_ask_price between 0 and 1)
    and (midpoint_price is null or midpoint_price between 0 and 1)
    and (last_trade_price is null or last_trade_price between 0 and 1)
    and (selected_price is null or selected_price between 0.000001 and 1)
  ),
  constraint pfie_market_observation_spread_nonnegative check (spread is null or spread >= 0),
  constraint pfie_market_observation_sizes_nonnegative check (
    (best_bid_size is null or best_bid_size >= 0)
    and (best_ask_size is null or best_ask_size >= 0)
    and (volume_24h is null or volume_24h >= 0)
    and (liquidity is null or liquidity >= 0)
  ),
  constraint pfie_market_observation_book_order check (
    best_bid_price is null or best_ask_price is null or best_bid_price <= best_ask_price
  ),
  constraint pfie_market_observation_selected_midpoint check (
    selected_price is null or (
      midpoint_price is not null
      and best_bid_price is not null
      and best_ask_price is not null
      and selected_price = midpoint_price
    )
  ),
  constraint pfie_market_observation_eligibility_reason check (
    (is_eligible and selected_price is not null and ineligible_reason is null)
    or (not is_eligible and selected_price is null and ineligible_reason is not null)
  ),
  constraint pfie_market_observation_dedupe unique (market_outcome_id, source_timestamp, book_hash)
);

create index if not exists pfie_market_observations_latest_idx
  on public.pfie_market_observations(market_outcome_id, source_timestamp desc, observed_at desc);
create index if not exists pfie_market_observations_eligible_idx
  on public.pfie_market_observations(market_outcome_id, source_timestamp desc)
  where is_eligible;

create table if not exists public.pfie_market_sync_runs (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null references public.pfie_market_providers(provider_key),
  run_kind text not null check (run_kind in ('discovery', 'orderbook', 'reconciliation')),
  status text not null default 'running'
    check (status in ('running', 'succeeded', 'partial', 'failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  events_discovered integer not null default 0 check (events_discovered >= 0),
  markets_discovered integer not null default 0 check (markets_discovered >= 0),
  outcomes_observed integer not null default 0 check (outcomes_observed >= 0),
  observations_written integer not null default 0 check (observations_written >= 0),
  observations_rejected integer not null default 0 check (observations_rejected >= 0),
  request_count integer not null default 0 check (request_count >= 0),
  errors jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint pfie_market_sync_finished_after_start check (
    finished_at is null or finished_at >= started_at
  ),
  constraint pfie_market_sync_errors_size check (octet_length(errors::text) <= 65536),
  constraint pfie_market_sync_metadata_size check (octet_length(metadata::text) <= 65536)
);

create index if not exists pfie_market_sync_runs_recent_idx
  on public.pfie_market_sync_runs(provider_key, started_at desc);

-- All market data is server-only. Member-facing routes return a minimal validated read model.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'pfie_market_events',
    'pfie_markets',
    'pfie_market_outcomes',
    'pfie_market_observations',
    'pfie_market_sync_runs'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from anon, authenticated', table_name);
    execute format('grant all on public.%I to service_role', table_name);
  end loop;
end
$$;

grant usage, select on sequence public.pfie_market_observations_id_seq to service_role;

alter table public.pfie_market_providers enable row level security;
revoke all on public.pfie_market_providers from anon;
revoke all on public.pfie_market_providers from authenticated;
grant select, update on public.pfie_market_providers to authenticated;
grant all on public.pfie_market_providers to service_role;

drop policy if exists pfie_market_providers_admin_select on public.pfie_market_providers;
create policy pfie_market_providers_admin_select
  on public.pfie_market_providers for select to authenticated
  using (public.is_admin());

drop policy if exists pfie_market_providers_admin_update on public.pfie_market_providers;
create policy pfie_market_providers_admin_update
  on public.pfie_market_providers for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

comment on table public.pfie_market_providers is
  'Server-side provider rights and enablement registry for prediction-market data. Disabled by default.';
comment on table public.pfie_market_events is
  'Polymarket Gamma event discovery and PFIE fixture mapping. PSL and non-football fixtures are rejected.';
comment on table public.pfie_markets is
  'Canonical provider market metadata. One fixture event can contain separate binary contracts for home/draw/away.';
comment on table public.pfie_market_outcomes is
  'Binary YES/NO outcome asset identifiers; v1 token IDs and v2 position IDs remain explicitly typed.';
comment on table public.pfie_market_observations is
  'Time-series CLOB book observations. selected_price is midpoint only; reciprocal is a display-equivalent, not bookmaker odds.';
comment on table public.pfie_market_sync_runs is
  'Service-only operational ledger for discovery, order-book and reconciliation runs.';

notify pgrst, 'reload schema';
