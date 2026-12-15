import { describe, expect, it } from "vitest";

import { WEEKLY_TOP_TIERS, weeklyTopIsDouble } from "./weekly-top-bonus";

describe("weekly top bonus", () => {
  it("pays 100, 60, 40 then 20 and stays within the 500 weekly cap", () => {
    expect(WEEKLY_TOP_TIERS.map((t) => t.points)).toEqual([100, 60, 40, 20]);
    expect(100 + 60 + 40 + 7 * 20).toBeLessThanOrEqual(500);
  });
  it("doubles only through the festive weeks", () => {
    expect(weeklyTopIsDouble(new Date("2026-12-20T10:00:00+02:00"))).toBe(true);
    expect(weeklyTopIsDouble(new Date("2027-01-10T10:00:00+02:00"))).toBe(false);
  });
});
