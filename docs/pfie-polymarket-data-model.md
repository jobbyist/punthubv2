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
5. pfie_market_observations: append-only top-of-bo¶»§q«^