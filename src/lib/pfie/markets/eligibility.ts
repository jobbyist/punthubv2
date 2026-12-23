import type { PolymarketMarketStatus } from "./types";

/**
 * Conservative launch thresholds. The 20-minute freshness window allows for the
 * 15-minute Vercel snapshot cadence plus scheduling jitter; it is not a live-trading feed.
 */
export const POLYMARKET_ELIGIBILITY_THRESHOLDS = Object.freeze({
  maxSourceAgeMs: 20 * 60 * 1000,
  maxObservationAgeMs: 20 * 60 * 1000,
  maxFutureClockSkewMs: 30 * 1000,
  maxSpread: 0.04,
  minLiquidityUsd: 1_000,
  minVolume24hUsd: 500,
  minTopOfBookNotionalUsd: 25,
  minProbability: 0.02,
  maxProbability: 0.98,
});

export type PolymarketIneligibleReason =
  | "market_not_active"
  | "market_not_accepting_orders"
  | "order_book_disabled"
  | "missing_two_sided_book"
  | "crossed_book"
  | "invalid_timestamp"
  | "future_source_timestamp"
  | "future_observation_timestamp"
  | "stale_source_timestamp"
  | "stale_observation"
  | "invalid_midpoint"
  | "spread_too_wide"
  | "insufficient_liquidity"
  | "insufficient_volume"
  | "insufficient_top_of_book_depth"
  | "probability_out_of_range";

export interface PolymarketEligibilityInput {
  marketStatus: PolymarketMarketStatus;
  acceptingOrders: boolean;
  enableOrderBook: boolean;
  sourceTimestamp: string;
  observedAt: string;
  bestBidPrice: number | null;
  bestBidSize: number | null;
  bestAskPrice: number | null;
  bestAskSize: number | null;
  midpointPrice: number | null;
  spread: number | null;
  volume24h: number | null;
  liquidity: number | null;
  nowMs?: number;
}

export interface PolymarketEligibilityResult {
  isEligible: boolean;
  selectedPrice: number | null;
  ineligibleReason: PolymarketIneligibleReason | null;
}

function reject(reason: PolymarketIneligibleReason): PolymarketEligibilityResult {
  return { isEligible: false, selectedPrice: null, ineligibleReason: reason };
}

export function evaluatePolymarketEligibility(
  input: PolymarketEligibilityInput,
): PolymarketEligibilityResult {
  const thresholds = POLYMARKET_ELIGIBILITY_THRESHOLDS;
  const nowMs = input.nowMs ?? Date.now();

  if (input.marketStatus !== "active") return reject("market_not_active");
  if (!input.acceptingOrders) return reject("market_not_accepting_orders");
  if (!input.enableOrderBook) return reject("order_book_disabled");

  if (
    input.bestBidPrice === null ||
    input.bestBidSize === null ||
    input.bestAskPrice === null ||
    input.bestAskSize === null
  ) {
    return reject("missing_two_sided_book");
  }
  if (input.bestBidPrice > input.bestAskPrice) return reject("crossed_book");
  if (input.midpointPrice === null || input.spread === null) {
    return reject("missing_two_sided_book");
  }

  const sourceMs = Date.parse(input.sourceTimestamp);
  const observedMs = Date.parse(input.observedAt);
  if (!Number.isFinite(sourceMs) || !Number.isFinite(observedMs))
    return reject("invalid_timestamp");
  if (sourceMs - nowMs > thresholds.maxFutureClockSkewMs) {
    return reject("future_source_timestamp");
  }
  if (observedMs - nowMs > thresholds.maxFutureClockSkewMs) {
    return reject("future_observation_timestamp");
  }
  if (nowMs - sourceMs > thresholds.maxSourceAgeMs) return reject("stale_source_timestamp");
  if (nowMs - observedMs > thresholds.maxObservationAgeMs) return reject("stale_observation");

  if (
    !Number.isFinite(input.midpointPrice) ||
    input.midpointPrice < thresholds.minProbability ||
    input.midpointPrice > thresholds.maxProbability
  ) {
    return reject("probability_out_of_range");
  }
  if (!Number.isFinite(input.spread) || input.spread < 0 || input.spread > thresholds.maxSpread) {
    return reject("spread_too_wide");
  }
  if (input.liquidity === null || input.liquidity < thresholds.minLiquidityUsd) {
    return reject("insufficient_liquidity");
  }
  if (input.volume24h === null || input.volume24h < thresholds.minVolume24hUsd) {
    return reject("insufficient_volume");
  }

  const bidNotional = input.bestBidPrice * input.bestBidSize;
  const askNotional = input.bestAskPrice * input.bestAskSize;
  if (
    bidNotional < thresholds.minTopOfBookNotionalUsd ||
    askNotional < thresholds.minTopOfBookNotionalUsd
  ) {
    return reject("insufficient_top_of_book_depth");
  }

  return { isEligible: true, selectedPrice: input.midpointPrice, ineligibleReason: null };
}

/** Reciprocal conversion for an eligible binary-market probability; null for invalid inputs. */
export function probabilityToDecimalEquivalent(probability: number): number | null {
  if (!Number.isFinite(probability) || probability <= 0 || probability > 1) return null;
  return Number((1 / probability).toFixed(4));
}

/**
 * Drawer-only research quote policy. This intentionally relaxes liquidity and spread
 * gates while preserving market-state, two-sided-book, probability and 24-hour age checks.
 * Strict eligibility above remains unchanged for PFIE/model ingestion.
 */
export const POLYMARKET_INDICATIVE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function evaluateIndicativePolymarketEligibility(
  input: PolymarketEligibilityInput,
): PolymarketEligibilityResult {
  const nowMs = input.nowMs ?? Date.now();
  if (input.marketStatus !== "active") return reject("market_not_active");
  if (!input.acceptingOrders) return reject("market_not_accepting_orders");
  if (!input.enableOrderBook) return reject("order_book_disabled");
  if (
    input.bestBidPrice === null ||
    input.bestBidSize === null ||
    input.bestAskPrice === null ||
    input.bestAskSize === null ||
    input.midpointPrice === null
  )
    return reject("missing_two_sided_book");
  if (
    !Number.isFinite(input.bestBidPrice) ||
    !Number.isFinite(input.bestAskPrice) ||
    !Number.isFinite(input.bestBidSize) ||
    !Number.isFinite(input.bestAskSize) ||
    input.bestBidPrice < 0 ||
    input.bestAskPrice > 1 ||
    input.bestBidSize <= 0 ||
    input.bestAskSize <= 0
  )
    return reject("missing_two_sided_book");
  if (input.bestBidPrice > input.bestAskPrice) return reject("crossed_book");
  const sourceMs = Date.parse(input.sourceTimestamp);
  const observedMs = Date.parse(input.observedAt);
  if (!Number.isFinite(sourceMs) || !Number.isFinite(observedMs))
    return reject("invalid_timestamp");
  if (sourceMs - nowMs > 5 * 60 * 1000) return reject("future_source_timestamp");
  if (observedMs - nowMs > 5 * 60 * 1000) return reject("future_observation_timestamp");
  if (nowMs - sourceMs > POLYMARKET_INDICATIVE_MAX_AGE_MS) return reject("stale_source_timestamp");
  if (nowMs - observedMs > POLYMARKET_INDICATIVE_MAX_AGE_MS) return reject("stale_observation");
  if (
    !Number.isFinite(input.midpointPrice) ||
    input.midpointPrice < 0.01 ||
    input.midpointPrice > 0.99
  )
    return reject("probability_out_of_range");
  return { isEligible: true, selectedPrice: input.midpointPrice, ineligibleReason: null };
}
