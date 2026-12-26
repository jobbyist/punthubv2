import { describe, expect, it } from "vitest";

import { freshPrice, parseBookmakerPrices, priceKey, PRICE_MAX_AGE_MS } from "./bookmaker-prices";

const row = {
  fixture_id: "fx",
  partner_slug: "1xbet",
  prices: { home: 2.1, draw: 3.5, away: 3.4 },
  read_at: "2026-12-26T10:15:00Z",
};

describe("parseBookmakerPrices", () => {
  it("keys complete prices by match and bookmaker", () => {
    expect(parseBookmakerPrices([row])[priceKey("fx", "1xbet")]).toEqual({
      home: 2.1,
      draw: 3.5,
      away: 3.4,
      readAt: row.read_at,
    });
  });

  it("drops a match with a missing or impossible price, and bad answers", () => {
    expect(parseBookmakerPrices([{ ...row, prices: { home: 2.1, draw: 3.5 } }])).toEqual({});
    expect(parseBookmakerPrices([{ ...row, prices: { home: 0.6, draw: 3.5, away: 3.4 } }])).toEqual(
      {},
    );
    expect(parseBookmakerPrices([{ ...row, read_at: null }])).toEqual({});
    expect(parseBookmakerPrices(null)).toEqual({});
  });
});

describe("freshPrice", () => {
  const price = parseBookmakerPrices([row])[priceKey("fx", "1xbet")];
  const at = (ms: number) => new Date(Date.parse(row.read_at) + ms);

  it("shows a price for six hours, then hides it", () => {
    expect(freshPrice(price, at(0))).toBe(price);
    expect(freshPrice(price, at(PRICE_MAX_AGE_MS - 1))).toBe(price);
    expect(freshPrice(price, at(PRICE_MAX_AGE_MS))).toBeNull();
  });

  it("shows nothing before the clock is known or without a price", () => {
    expect(freshPrice(price, null)).toBeNull();
    expect(freshPrice(undefined, at(0))).toBeNull();
  });
});
