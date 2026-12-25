# PFIE Polymarket data model and provider contract

Status: Phase 2 implementation candidate. The provider registry is seeded disabled. The migration is not applied to the live Supabase project.

## Source boundaries

- public.market_odds remains the licensed-bookmaker reference-odds store. It participates in pick odds verification and settlement-related logic. Polymarket data must never be inserted into it.
- pfie_market_* is the separate prediction-market store. It preserves provider event/market identity, binary outcome asset IDs, raw top-of-book facts and time-series observations.
- pfie_market_providers is the rights/enablement gate. Polymarket starts disabled and cannot be enabled until documented approval exists for collection, storage, display, attribution, retention and redistribution.
- The integration is read-only. No wallet, trade, order placement, member positions or private account data is in scope.

## Entity model

1. pfie_market_providers: provider configuration and data-rights approvals.
2. pfie_market_events: Gamma event identity and optional mapping to one canonical fixtures row. Unmatched events may be retained for later reconciliation.
3. pfie_markets: one provider contract within an event. A single football fixture may map to separate home-win, draw and away-win binary markets.
4. pfie_market_outcomes: YES/NO outcome asset IDs. The asset identifier is explicitly typed as a v1 token_id or v2 position_id.
5. pfie_market_observations: append-only top-of-book snapshots, source timestamp, ingest timestamp, hash, depth, spread, midpoint and a guarded decimal equivalent.
6. pfie_market_sync_runs: service-only operational ledger for discovery, order-book and reconciliation jobs.

## 1X2 representation

Polymarket's individual markets are binary YES/NO contracts. A fixture's 1X2 market is therefore represented as three pfie_markets rows with market_type = match_result and selection_key = home | draw | away. Each row has its own YES and NO outcome asset IDs. The YES contract's selected midpoint is the raw implied probability for that selection. decimal_equivalent = 1 / probability is a presentation equivalent only; it is not a bookmaker quote or an executable guarantee.

Do not force the three probabilities to sum to 1. Prediction-market spreads, fees, independent liquidity and market structure can make the raw values differ from a normalized 1X2 probability set. Calibration/normalization belongs in the later model layer and must preserve the source values.

## OddsProvider contract

OddsProvider standardizes fixture quotes while preserving sourceKind and priceFormat:

- Prediction market: raw price is a probability; midpoint is the preferred reference when both sides exist and pass later freshness/liquidity/spread checks.
- Bookmaker: raw price is decimal odds; implied probability is 1 / decimalOdds.
- Every quote carries source identity, fixture, market/selection, source timestamp and observation timestamp.
- A provider must fail closed for competitions it does not support. Polymarket uses an explicit allowlist; the Betway Premiership / PSL is excluded at the application and database layers and must use a separately approved bookmaker provider.

## Competition policy

The application allowlist includes the requested European and international football competitions, EFL Championship and League One/Two aliases, and selected major domestic cups. League One/Two may be enabled in the provider allowlist only once their canonical competitions and fixture coverage exist in Puntr. Unknown competitions fail closed. PSL, Betway Premiership, Premier Soccer League and all rugby competitions are excluded.

## Observation rules

- Store source timestamps and ingest timestamps separately.
- Persist bid and ask separately; never substitute last-trade price for a missing order book.
- The selected reference price is midpoint only in this schema. A later ingestion phase may choose to support best-ask as a distinct basis, but must not silently mix it with midpoint.
- A missing side, crossed book, stale timestamp, excessive spread, insufficient liquidity, inactive/closed market or disabled provider makes the observation ineligible. Phase 4 defines and monitors the numeric thresholds.
- Never infer zero probability from missing data. Missing or rejected prices remain null and carry an explicit reason.
- Keep observations append-only; use the provider market and outcome tables as the current metadata catalogue.
- Retention and pruning are not activated in this phase because the provider's retention rights remain unapproved.

## Learning and privacy boundaries

- This schema stores market-source data only; it does not ingest member chat, free text, private messages, account identifiers or synthetic activity.
- Human member activity, if later used, continues through the existing explicit pfie_learning consent, allowlist, pseudonymisation and withdrawal/deletion workflow.
- Synthetic sessions and research remain a separate secondary dataset and never count as human activity.
- Candidate model calibration is evaluated against independently verified PFIE outcomes. Model versions are promoted only after holdout validation; no uncontrolled live weight mutation.

## Migration and rollout

The migration 20261220161000_pfie_polymarket_market_data.sql is a review artifact only. It is not applied to live Supabase in this PR. The provider seed is disabled. Phase 3 implements Gamma discovery and CLOB snapshots behind the rights gate; Phase 4 adds operational thresholds, staleness and liquidity controls. Production activation requires separate owner approval and documented rights review.

## Upstream API references

- Market identity and protocol-specific outcome IDs: https://docs.polymarket.com/market-data/market-details
- CLOB order-book fields and timestamps: https://docs.polymarket.com/api-reference/market-data/get-order-book
- Probability pricing and midpoint semantics: https://docs.polymarket.com/concepts/prices-orderbook

The schema stores v1 CTF token IDs and v2 position IDs as distinct identifier kinds. The connector must use the market version to choose the correct asset ID field; it must not infer the protocol from which identifier arrays happen to be populated.
