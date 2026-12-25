import { describe, expect, it } from "vitest";

import { canStack, legsOf, toggleLeg } from "./pick-ticket";

describe("pick ticket", () => {
  it("keeps one outcome per market and removes it on a second tap", () => {
    const one = toggleLeg({}, "1X2", "home");
    expect(toggleLeg(one, "1X2", "away")).toEqual({ "1X2": "away" });
    expect(toggleLeg(one, "1X2", "home")).toEqual({});
  });
  it("lists parts in a fixed order", () => {
    expect(legsOf({ OU25: "over", "1X2": "home" }).map((l) => l.market)).toEqual(["1X2", "OU25"]);
  });
  it("stacks two or three markets, never double chance", () => {
    expect(canStack(legsOf({ "1X2": "home" }))).toBe(false);
    expect(canStack(legsOf({ "1X2": "home", OU25: "over" }))).toBe(true);
    expect(canStack(legsOf({ DC: "1X", OU25: "over" }))).toBe(false);
  });
});
