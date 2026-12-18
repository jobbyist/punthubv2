import { describe, expect, it } from "vitest";

import { daysToGate, gateOutcome, pct, PHASE_1_TARGETS } from "./north-star";

describe("north star gate", () => {
  it("scales only at 250+ WAP with W4 of 25%+", () => {
    expect(gateOutcome(250, 25)).toBe("scale");
    expect(gateOutcome(400, 24.9)).toBe("iterate");
    expect(gateOutcome(300, null)).toBe("iterate");
  });
  it("iterates between 75 and 249 and rethinks under 75", () => {
    expect(gateOutcome(75, 40)).toBe("iterate");
    expect(gateOutcome(249, 40)).toBe("iterate");
    expect(gateOutcome(74, 90)).toBe("rethink");
  });
  it("rounds percentages to one decimal and returns null with no cohort", () => {
    expect(pct(1, 3)).toBe(33.3);
    expect(pct(0, 0)).toBeNull();
  });
  it("counts days to 13 Mar 2027 and never goes negative", () => {
    expect(daysToGate(new Date("2026-12-18T10:00:00Z"))).toBe(85);
    expect(daysToGate(new Date("2027-04-01T00:00:00Z"))).toBe(0);
  });
  it("keeps the phase 1 targets from the report", () => {
    expect(PHASE_1_TARGETS).toMatchObject({
      wap: 40,
      cumulativeSignups: 150,
      activationPct: 35,
      privateLeagues: 10,
      pushSubscribers: 30,
    });
  });
});
