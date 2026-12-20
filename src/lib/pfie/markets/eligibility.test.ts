import { describe, expect, it } from "vitest";

import { evaluatePolymarketObservation, POLYMARKET_GUARDRAILS } from "./eligibility";

const now = Date.parse("2026-12-20T18:00:00.000Z");
const book = {
  sourceTimestamp: new Date(now - 60_000).toISOString(),
  bestBidPrice: 0.49,
  bestBidSize: 100,
  bestAskPrice: 0.53,
  bestAskSize: 100,
  midpointPrice: 0.51,
  spread: 0.04,
  volume24h: 500,
  liquidity: 1_000,
};

describe("Polymarket market-observation eligibility", () => {
  it("accepts a fresh, two-sided, liquid quote and converts probability to decimal equivalent", () => {
    const result = evaluatePolymarketObservation(book, now);
    expect(result.eligible).toBe(true);
    expect(result.selectedPrice).toBe(0.51);
    expect(result.decimalEquivalent).toBe(1.9608);
    expect(result.reason).toBeNull();
  });

  it("rejects stale source timestamps", () => {
    const result = evaluatePolymarketObservation({
      ...book,
      sourceTimestamp: new Date(now - POLYMARKET_GUARDRAILS.maxQuoteAgeMs - 1).toISOString(),
    }, now);
    expect(result.reason).toBe("stale_quote");
  });

  it("rejects invalid and materially future timestamps", () => {
    expect(evaluatePolymarketObservation({ ...book, sourceTimestamp: "not-a-date" }, now).reason)
      .toBe("invalid_source_timestamp");
    expect(evaluatePolymarketObservation({
      ...book,
      sourceTimestamp: new Date(now + POLYMARKET_GUARDRAILS.maxFutureClockSkewMs + 1).toISOString(),
    }, now).reason).toBe("future_source_timestamp");
  });

  it("rejects one-sided books", () => {
    expect(evaluatePolymarketObservation({ ...book, bestAskPrice: null }, now).reason)
      .toBe("missing_two_sided_book");
  });

  it("rejects crossed books and invalid probability bounds", () => {
    expect(evaluatePolymarketObservation({ ...book, bestBidPrice: 0.55, bestAskPrice: 0.53 }, now).reason)
      .toBe("crossed_book");
    expect(evaluatePolymarketObservation({ ...book, midpointPrice: 1 }, now).reason)
      .toBe("invalid_probability");
  });

  it("rejects spreads above the absolute probability-point limit", () => {
    expect(evaluatePolymarketObservation({ ...book, spread: 0.081 }, now).reason)
      .toBe("wide_spread");
  });

  it("rejects missing or insufficient liquidity and volume", () => {
    expect(evaluatePolymarketObservation({ ...book, liquidity: null }, now).reason)
      .toBe("low_liquidity");
    expect(evaluatePolymarketObservation({ ...book, liquidity: 249 }, now).reason)
      .toBe("low_liquidity");
    expect(evaluatePolymarketObservation({ ...book, volume24h: 99 }, now).reason)
      .toBe("low_volume_24h");
  });

  it("rejects insufficient depth on either side", () => {
    expect(evaluatePolymarketObservation({ ...book, bestBidSize: 1 }, now).reason)
      .toBe("shallow_bid_depth");
    expect(evaluatePolymarketObservation({ ...book, bestAskSize: 1 }, now).reason)
      .toBe("shallow_ask_depth");
  });

  it("never emits a selected price for an ineligible observation", () => {
    const result = evaluatePolymarketObservation({ ...book, spread: 0.2 }, now);
    expect(result.eligible).toBe(false);
    expect(result.selectedPrice).toBeNull();
    expect(result.decimalEquivalent).toBeNull();
    expect(result.reason).not.toBeNull();
  });
});
