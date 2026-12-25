# PFIE Polymarket Phase 4 — eligibility, quote provider and Match Card delivery

## Scope

Phase 4 turns Phase 3 raw order-book observations into guarded, model-consumable prediction-market quotes. It does not change bookmaker reference odds, settlement, member picks or PUNT AI chat retention.

## Launch eligibility policy

A quote is eligible only when all of the following are true:

| Gate | Launch threshold |
|---|---:|
| Market status | Active |
| Order acceptance | Enabled |
| Order book | Enabled |
| Source timestamp age | At most 20 minutes |
| Observation age | At most 20 minutes |
| Clock skew | At most 30 seconds into the future |
| Best bid and ask | Both present, uncrossed |
| Midpoint probability | 0.02–0.98 |
| Absolute spread | At most 0.04 |
| Gamma 24-hour volume | At least $500 |
| Gamma market liquidity | At least $1,000 |
| Best bid notional | At least $25 |
| Best ask notional | At least $25 |

The 20-minute freshness window is deliberately aligned with the 15-minute CLOB snapshot schedule plus scheduler jitter. This is a pre-match reference feed, not a tick-level trading feed. Thresholds are centralised in `src/lib/pfie/markets/eligibility.ts` and covered by unit tests.

Only the order-book midpoint is selected. A valid binary probability (p) is preserved as the raw implied probability and converted to its decimal equivalent using (1/p). The three 1X2 probabilities are not forcibly normalised; they remain source prices with provenance. Missing, stale, thin, crossed, out-of-range or suspended markets fail closed with a reason code and no selected price.

## Provider architecture

- `PolymarketOddsProvider` implements the generic `OddsProvider` interface with `sourceKind = prediction_market`.
- Provider access rechecks the database rights registry and the six approval flags.
- The provider reads the latest-observation view, rechecks freshness and the current quality thresholds, and emits only eligible quotes.
- Quotes preserve provider, source kind, fixture, market type, selection, raw probability, price format, decimal equivalent, midpoint basis, source timestamp, observed timestamp, spread, volume and liquidity.
- A read-only server function supplies the Match Card drawer with the complete Home / Draw / Away comparison. The drawer shows all three prices only when all three selections pass eligibility.
- The component's illustrative demo values are restricted to development builds; they cannot be exposed by a production query string.

## Data boundaries

- The provider remains separate from `public.market_odds`, which is reserved for bookmaker reference prices and pick-validation/settlement semantics.
- No member personal data, private messages, picks, PUNT AI chat history, wallet information, synthetic activity, orders or trades are sent to Polymarket.
- No market price is inserted into a member pick or used to settle a pick.
- PUNT AI's conversational rules continue to prohibit betting tips, staking advice and bookmaker-price quoting. The market quote adapter is a separate structured PFIE signal.

## Operational notes

Gamma discovery runs every six hours. CLOB REST snapshots run every 15 minutes. The persistent WebSocket adapter remains an optional future worker integration and is not started inside Vercel serverless handlers.

The first order-book cron can legitimately write zero observations before the first Gamma discovery run has populated fixture-market mappings. Check `pfie_market_sync_runs` for discovery and order-book run outcomes before diagnosing the feed as unavailable.
