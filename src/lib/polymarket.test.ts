import { describe, expect, it } from "vitest";

import { isPolymarketCompetitionEligible } from "@/lib/polymarket";

describe("Polymarket competition eligibility", () => {
  it("excludes the PSL key and Betway Premiership label", () => {
    expect(isPolymarketCompetitionEligible("psl")).toBe(false);
    expect(isPolymarketCompetitionEligible("Betway Premiership")).toBe(false);
    expect(isPolymarketCompetitionEligible("PSL South Africa")).toBe(false);
  });

  it("allows other football competitions", () => {
    expect(isPolymarketCompetitionEligible("epl")).toBe(true);
    expect(isPolymarketCompetitionEligible("UEFA Champions League")).toBe(true);
  });
});
