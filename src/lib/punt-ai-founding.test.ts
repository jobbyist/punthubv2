import { describe, expect, it } from "vitest";

import { PUNT_AI_FOUNDING_CREDIT_COST, quotedCost } from "./punt-ai.logic";

describe("Founding free-credit rate", () => {
  it("uses the quoted price and falls back to the standard one", () => {
    expect(quotedCost({ credits: PUNT_AI_FOUNDING_CREDIT_COST, free: 3 })).toBe(3);
    expect(quotedCost(null)).toBe(2);
  });
});
