import { describe, expect, it } from "vitest";

import { PUNT_AI_FOUNDING_CREDIT_COST, puntAiAccess, quotedCost } from "./punt-ai.logic";

describe("Founding free-credit rate", () => {
  it("uses the quoted price and falls back to the standard one", () => {
    expect(quotedCost({ credits: PUNT_AI_FOUNDING_CREDIT_COST, free: 3 })).toBe(3);
    expect(quotedCost(null)).toBe(2);
  });
  it("needs enough credits for the quoted price", () => {
    expect(puntAiAccess({ pro: false, balance: 2, confirmed: true, cost: 3 }).ok).toBe(false);
    expect(puntAiAccess({ pro: false, balance: 3, confirmed: true, cost: 3 })).toEqual({
      ok: true,
      charge: 3,
    });
  });
});
