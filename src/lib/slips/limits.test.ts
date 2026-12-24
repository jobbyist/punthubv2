import { describe, expect, it } from "vitest";

import { FEATURES } from "@/lib/economics";

import { aiCapFor, SLIP_AI_CREDITS, slipPlan } from "./limits";

describe("betslip converter plans", () => {
  it("is open to everyone before paid features start", () => {
    expect(slipPlan({ paidLive: false, pro: false, balance: 0 })).toBe("open");
    expect(aiCapFor("open")).toBe(5);
    expect(slipPlan({ paidLive: false, pro: true, balance: 0 })).toBe("pro");
  });

  it("needs Pro or enough credits afterwards", () => {
    expect(slipPlan({ paidLive: true, pro: false, balance: 2 })).toBe("free");
    expect(slipPlan({ paidLive: true, pro: false, balance: 3 })).toBe("payg");
    expect(slipPlan({ paidLive: true, pro: true, balance: 0 })).toBe("pro");
    expect(aiCapFor("pro")).toBe(aiCapFor("payg"));
    expect(aiCapFor("free")).toBe(0);
  });

  it("charges the price the unit economics were checked against", () => {
    expect(SLIP_AI_CREDITS).toBe(FEATURES.slip.credits);
  });
});
