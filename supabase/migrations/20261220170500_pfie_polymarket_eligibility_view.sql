-- A service-role-only latest-observation view gives PFIE one canonical quote per market outcome.
-- Eligibility is evaluated by the ingestion worker; consumers still re-check timestamp freshness.

create index if not exists pfie_market_observations_latest_tiebreak_idx
  on public.pfie_market_observations(market_outcome_id, source_timestamp desc, observed_at desc, id desc);

create or replace view public.pfie_latest_market_observations as
select distinct on (market_outcome_id)
  id,
  market_outcome_id,
  source_timestamp,
  observed_at,
  book_hash,
  best_bid_price,
  best_bid_size,
  best_ask_price,
  best_ask_size,
  midpoint_price,
  spread,
  last_trade_price,
  volume_24h,
  liquidity,
  selected_price,
  decimal_equivalent,
  is_eligible,
  ineligible_reason
from public.pfie_market_observations
order by market_outcome_id, source_timestamp desc, observed_at desc, id desc;

revoke all on public.pfie_latest_market_observations from public, anon, authenticated;
grant select on public.pfie_latest_market_observations to service_role;

comment on view public.pfie_latest_market_observations is
  'Latest read-only Polymarket market outcome observation for server-side PFIE use; not bookmaker odds.';
