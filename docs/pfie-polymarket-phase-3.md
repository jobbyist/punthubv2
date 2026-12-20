# PFIE Polymarket ingestion — Phase 3

Status: implementation candidate. This phase adds read-only Gamma discovery, CLOB order-book snapshots, strict fixture reconciliation and a persistent-worker WebSocket adapter. It does not apply the Phase 2 migration or activate collection.

## Runtime gates

The cron route `/api/cron/pfie-polymarket-sync` requires `Authorization: Bearer $CRON_SECRET`. It returns disabled unless `PFIE_POLYMARKET_INGESTION_ENABLED=true`, the Phase 2 provider registry exists, and the provider row is enabled with all six rights approvals, evidence URL, reviewer and review timestamp. A missing migration or incomplete approval fails closed.

Manual modes:
- `?kind=discovery`: discover upcoming active Gamma events and persist only uniquely matched, eligible PFIE soccer fixtures.
- `?kind=orderbook`: retrieve public CLOB books for active markets and append observations.

No Vercel cron schedule is enabled in this phase. This avoids recurring API requests before rights approval, migration application and an owner-approved budget/cadence.

## Discovery and reconciliation

Gamma `GET /events` is queried in bounded pages, with active/open filters and a 21-day fixture window. Events must match exactly one canonical PFIE soccer fixture by both team names and a kickoff window of at most 18 hours. Competition identity comes from the Puntr fixture, not a guessed league label. Unknown competitions, non-soccer fixtures, ambiguous matches and PSL/Betway Premiership fixtures fail closed.

Markets are retained only when Gamma supplies an explicit supported version and a binary Yes/No outcome pair in canonical order. v1 reads `clobTokenIds`; v2 reads `positionIds`, selected by the explicit `version` field. Unsupported versions, missing IDs and reversed/ambiguous outcomes are ignored. The adapter classifies match-result home/draw/away, BTTS and explicit over/under goal lines. It never maps a market to bookmaker odds.

## CLOB snapshots

The CLOB `POST /books` batch endpoint (with a single-book `GET /book?token_id=...` adapter) is normalised to best bid, best ask, sizes, midpoint, spread, last trade, source timestamp and book hash. Best bid is the maximum bid price; best ask is the minimum ask price. A midpoint exists only for a non-crossed two-sided book. Last trade is retained separately and never substitutes for a missing side.

Phase 3 deliberately writes observations as ineligible with `selected_price=null` and reason `phase_4_eligibility_thresholds_pending` (or a missing/crossed-book reason). Numeric freshness, spread and liquidity thresholds are Phase 4. Consequently no price is yet eligible for PUNT AI or Match Card display.

## WebSocket design

The market-channel adapter subscribes to unique outcome asset IDs, accepts full `book` snapshots, marks `price_change` assets for REST refresh, sends periodic PINGs and reconnects with bounded exponential backoff (1–30 seconds). It is intentionally not started from a Vercel route: Vercel request handlers are short-lived and are not durable WebSocket workers. Phase 3 includes the reusable adapter and reconnect contract; production streaming requires a separately hosted persistent worker and an approved operational budget. REST snapshots remain the supported Vercel ingestion path.

## Data and privacy boundaries

All writes target `pfie_market_*` only. `public.market_odds` and the licensed bookmaker pipeline are untouched. No wallets, orders, positions, trades, member chat, private messages or synthetic activity are read. Human learning consent and synthetic-data separation remain unchanged. The provider remains disabled by default.

## Scheduling and rollout

After legal review, rights evidence, Phase 2 migration approval and owner activation, the owner can choose a low-frequency discovery schedule and a separately budgeted snapshot cadence. Do not enable continuous polling or WebSockets without observing request volume, API response limits, Vercel execution limits and the provider's data-use terms.

## Upstream references

- Gamma events discovery: https://docs.polymarket.com/api-reference/events/list-events
- Market version and asset identifiers: https://docs.polymarket.com/market-data/market-details
- CLOB order book: https://docs.polymarket.com/api-reference/market-data/get-order-book\n- CLOB batch order books: https://docs.polymarket.com/api-reference/market-data/get-order-books-request-body
- Market WebSocket: https://docs.polymarket.com/api-reference/wss/market
- Price and midpoint semantics: https://docs.polymarket.com/concepts/prices-orderbook
