import type { NormalisedBook } from "./polymarket";

export const POLYMARKET_GUARDRAILS = {
  /** Cron runs every 15 minutes; allow one missed cycle plus a small delivery margin. */
  maxQuoteAgeMs: 20 * 60 * 1000,
  /** Absolute probability-point spread, not relative percentage. */
  maxSpread: 0.08,
  minLiquidityUsd: 250,
  minVolume24hUsd: 100,
  /** Minimum executable notional at both top-of-book levels. */
  minTopOfBookDepthUsd: 10,
  minProbability: 0.01,
  maxProbability: 0.99,
  maxFutureClockSkewMs: 30 * 1000,
} as const;

export type PolymarketIneligibleReason =
  | "invalid_source_timestamp"
  | "future_source_timestamp"
  | "stale_quote"
  | "missing_two_sided_book"
  | "crossed_book"
  | "invalid_probability"
  | "wide_spread"
  | "low_liquidity"
  | "low_volume_24h"
  | "shallow_bid_depth"
  | "shallow_ask_depth";

export interface PolymarketEligibilityInput extends Pick<
  NormalisedBook,
  | "sourceTimestamp"
  | "bestBidPrice"
  | "bestBidSize"
  | "bestAskPrice"
  | "bestAskSize"
  | "midpointPrice"
  | "spread"
> {
  volume24h: number | null;
  liquidity: number | null;
}

export interface PolymarketEligibilityResult {
  eligible: boolean;
  selectedPrice: number | null;
  decimalEquivalent: number | null;
  reason: PolymarketIneligibleReason | null;
  quoteAgeMs: number | null;
  bidDepthUsd: number | null;
  askDepthUsd: number | null;
}

export function evaluatePolymarketObservation(
  input: PolymarketEligibilityInput,
  nowMs = Date.now(),
): PolymarketEligibilityResult {
  const sourceMs = Date.parse(input.sourceTimestamp);
  const quoteAgeMs = Number.isFinite(sourceMs) ? nowMs - sourceMs : null;
  const bidDepthUsd =
    input.bestBidPrice !== null && input.bestBidSize !== null
      ? input.bestBidPrice * input.bestBidSize
      : null;
  const askDepthUsd =
    input.bestAskPrice !== null && input.bestAskSize !== null
      ? input.bestAskPrice * input.bestAskSize
      : null;

  const reject = (reason: PolymarketIneligibleReason): PolymarketEligibilityResult => ({
    eligible: false,
    selectedPrice: null,
    decimalEquivalent: null,
    reason,
    quoteAgeMs,
    bidDepthUsd,
    askDepthUsd,
  });

  if (quoteAgeMs === null) return reject("invalid_source_timestamp");
  if (quoteAgeMs < -POLYMARKET_GUARDRAILS.maxFutureClockSkewMs) {
    return reject("future_source_timestamp");
  }
  if (quoteAgeMs > POLYMARKET_GUARDRAILS.maxQuoteAgeMs) return reject("stale_quote");
  if (
    input.bestBidPrice !== null &&
    input.bestAskPrice !== null &&
    input.bestBidPrice > input.bestAskPrice
  ) {
    return reject("crossed_book");
  }
  if (
    input.bestBidPrice === null ||
    input.bestAskPrice === null ||
    input.bestBidSize === null ||
    input.bestAskSize === null ||
    input.midpointPrice === null ||
    input.spread === null
  ) {
    return reject("missing_two_sided_book");
  }
  if (
    input.midpointPrice < POLYMARKET_GUARDRAILS.minProbability ||
    input.midpointPrice > POLYMARKET_GUARDRAILS.maxProbability
  ) {
    return reject("invalid_probability");
  }
  if (input.spread > POLYMARKET_GUARDRAILS.maxSpread) return reject("wide_spread");
  if (input.liquidity === null || input.liquidity < POLYMARKET_GUARDRAILS.minLiquidityUsd) {
    return reject("low_liquidity");
  }
  if (input.volume24h === null || input.volume24h < POLYMARKET_GUARDRAILS.minVolume24hUsd) {
    return reject("low_volume_24h");
  }
  if (bidDepthUsd === null || bidDepthUsd < POLYMARKET_GUARDRAILS.minTopOfBookDepthUsd) {
    return reject("shallow_bid_depth");
  }
  if (askDepthUsd === null || askDepthUsd < POLYMARKET_GUARDRAILS.minTopOfBookDepthUsd) {
    return reject("shallow_ask_depth");
  }

  return {
    eligible: true,
    selectedPrice: input.midpointPrice,
    decimalEquivalent: Number((1 / input.midpointPrice).toFixed(4)),
    reason: null,
    quoteAgeMs,
    bidDepthUsd,
    askDepthUsd,
  };
}
