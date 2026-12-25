import { describe, expect, it } from "vitest";

import {
  evaluatePolymarketEligibility,
  evaluateIndicativePolymarketEligibility,
  POLYMARKET_INDICATIVE_MAX_AGE_MS,
  probabilityToDecimalEquivalent,
  POLYMARKET_ELIGIBILITY_THRESHOLDS,
  type PolymarketEligibilityInput,
} from "./eligibility";

const NOW = Date.parse("2026-12-20T16:00:00.000Z");

function input(overrides: Partial<PolymarketEligibilityInput> = {}): PolymarketEligibilityInput {
  return {
    marketStatus: "active",
    acceptingOrders: true,
    enableOrderBook: true,
    sourceTimestamp: new Date(NOW - 60_000).toISOString(),
    observedAt: new Date(NOW - 10_000).toISOString(),
    bestBidPrice: 0.49,
    bestBidSize: 100,
    bestAskPrice: 0.51,
    bestAskSize: 100,
    midpointPrice: 0.5,
    spread: 0.02,
    volume24h: 10_000,
    liquidity: 5_000,
    nowMs: NOW,
    ...overrides,
  };
}

describe("evaluatePolymarketEligibility", () => {
  it("accepts a fresh, liquid, two-sided midpoint quote", () => {
    expect(evaluatePolymarketEligibility(input())).toEqual({
      isEligible: true,
      selectedPrice: 0.5,
      ineligibleReason: null,
    });
  });

  it("converts binary probabilities to reciprocal decimal equivalents", () => {
    expect(probabilityToDecimalEquivalent(0.5)).toBe(2);
    expect(probabilityToDecimalEquivalent(0.02)).toBe(50);
    expect(probabilityToDecimalEquivalent(0)).toBeNull();
    expect(probabilityToDecimalEquivalent(1.1)).toBeNull();
  });

  it("uses midpoint only and enforces the configured launch guardrails", () => {
    expect(POLYMARKET_ELIGIBILITY_THRESHOLDS.maxSourceAgeMs).toBe(20 * 60 * 1000);
    expect(POLYMARKET_ELIGIBILITY_THRESHOLDS.maxSpread).toBe(0.04);
    expect(evaluatePolymarketEligibility(input({ midpointPrice: 0.01 })).ineligibleReason).toBe(
      "probability_out_of_range",
    );
  });

  it.each([
    [{ marketStatus: "suspended" as const }, "market_not_active"],
    [{ acceptingOrders: false }, "market_not_accepting_orders"],
    [{ enableOrderBook: false }, "order_book_disabled"],
    [{ bestBidPrice: null }, "missing_two_sided_book"],
    [{ bestBidPrice: 0.52, midpointPrice: null, spread: null }, "crossed_book"],
    [{ sourceTimestamp: "not-a-date" }, "invalid_timestamp"],
    [{ sourceTimestamp: new Date(NOW + 60_000).toISOString() }, "future_source_timestamp"],
    [{ observedAt: new Date(NOW + 60_000).toISOString() }, "future_observation_timestamp"],
    [{ sourceTimestamp: new Date(NOW - 21 * 60_000).toISOString() }, "stale_source_timestamp"],
    [{ observedAt: new Date(NOW - 21 * 60_000).toISOString() }, "stale_observation"],
    [{ spread: 0.05 }, "spread_too_wide"],
    [{ liquidity: 999 }, "insufficient_liquidity"],
    [{ volume24h: 499 }, "insufficient_volume"],
    [{ bestBidSize: 1 }, "insufficient_top_of_book_depth"],
  ])("rejects unsafe market data (%s)", (overrides, reason) => {
    expect(evaluatePolymarketEligibility(input(overrides)).ineligibleReason).toBe(reason);
  });
});

describe("evaluateIndicativePolymarketEligibility", () => {
  it("allows wider spreads and lower liquidity for clearly labelled research display", () => {
    expect(
      evaluateIndicativePolymarketEligibility(
        input({
          spread: 0.25,
          liquidity: 10,
          volume24h: null,
          bestBidPrice: 0.46,
          bestAskPrice: 0.71,
          midpointPrice: 0.585,
        }),
      ),
    ).toEqual({ isEligible: true, selectedPrice: 0.585, ineligibleReason: null });
  });

  it("allows snapshots up to 24 hours old but rejects older data", () => {
    expect(POLYMARKET_INDICATIVE_MAX_AGE_MS).toBe(24 * 60 * 60 * 1000);
    expect(
      evaluateIndicativePolymarketEligibility(
        input({
          sourceTimestamp: new Date(NOW - 23 * 60 * 60 * 1000).toISOString(),
        }),
      ).isEligible,
    ).toBe(true);
    expect(
      evaluateIndicativePolymarketEligibility(
        input({
          sourceTimestamp: new Date(NOW - 25 * 60 * 60 * 1000).toISOString(),
        }),
      ).ineligibleReason,
    ).toBe("stale_source_timestamp");
  });

  it("still rejects crossed books, missing sides and invalid probability estimates", () => {
    expect(
      evaluateIndicativePolymarketEligibility(input({ bestBidPrice: 0.6, bestAskPrice: 0.5 }))
        .ineligibleReason,
    ).toBe("crossed_book");
    expect(
      evaluateIndicativePolymarketEligibility(input({ bestAskPrice: null })).ineligibleReason,
    ).toBe("missing_two_sided_book");
    expect(
      evaluateIndicativePolymarketEligibility(input({ midpointPrice: 0.995 })).ineligibleReason,
    ).toBe("probability_out_of_range");
  });
});
