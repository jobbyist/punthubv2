# PFIE Polymarket pricing eligibility

## Purpose

Polymarket is a read-only prediction-market signal provider. Its binary YES/NO market observations are stored separately from bookmaker reference odds. PFIE uses only the YES-side midpoint for the corresponding Home, Draw or Away selection when the observation passes every guardrail below.

The decimal-equivalent display value is calculated as:

`decimal_equivalent = 1 / implied_probability`

The source probability is retained as-is. PFIE does not normalize the three 1X2 probabilities to sum to 100%, and does not present prediction-market prices as bookmaker offers.

## Initial guardrails

| Guardrail | Initial value | Rejection reason |
|---|---:|---|
| Maximum source quote age | 20 minutes | `stale_quote` |
| Maximum absolute bid/ask spread | 0.08 probability points (8 percentage points) | `wide_spread` |
| Minimum market liquidity | USD 250 | `low_liquidity` |
| Minimum 24-hour volume | USD 100 | `low_volume_24h` |
| Minimum top-of-book notional on each side | USD 10 | `shallow_bid_depth` / `shallow_ask_depth` |
| Valid midpoint probability | 0.01–0.99 | `invalid_probability` |
| Future timestamp tolerance | 30 seconds | `future_source_timestamp` |

A valid quote also requires a two-sided, non-crossed book and a valid source timestamp. The midpoint is the only selected price basis in this phase.

## Operational monitoring

Every order-book sync run records:
- The guardrail values used for that run.
- Count of eligible observations.
- Count of rejected observations.
- Rejection counts by reason.
- Request, outcome and observation counts.

Ineligible observations remain in the private PFIE observation store for diagnostics, but they never receive a selected price or enter the OddsProvider quote output. A run with no active markets is marked partial rather than reported as a successful quote refresh. When no active markets exist and no discovery run has completed in the previous six hours, the order-book job bootstraps a discovery pass before retrying.

## Match Card and model boundary

The Match Card's Puntr Model panel displays Polymarket Home / Draw / Away values only when all three selections have fresh eligible observations. Partial 1X2 sets are withheld. The panel shows source attribution and the latest observation time in SAST.

Polymarket remains a separate market signal. It does not change the deterministic model's confidence score, algorithmic read, training labels or historical performance. Any future model fusion must be evaluated against a holdout set, documented calibration metrics and a versioned model release.

The feed does not send member personal data, picks, private messages, PUNT AI chat history, payment information or synthetic-user activity to Polymarket. Synthetic activity remains segregated from real-member telemetry. PSL/Betway Premiership and non-football fixtures are not eligible for Polymarket sourcing.

## Threshold review

The initial thresholds are operational defaults, not claims of optimality. Review them after two weeks of observed coverage and compare rejection rates by competition, selection, spread, liquidity and market depth before changing them. Do not relax a threshold solely to increase the number of displayed prices.
