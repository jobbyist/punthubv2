import { describe, expect, it } from "vitest";

import { countdown, parsePromoState, pickPromo, PROMO_GAP_MS } from "./exit-promo";

const now = 10 * PROMO_GAP_MS;

describe("exit pop-ups", () => {
  it("never repeats a completed campaign", () => {
    const state = { ...parsePromoState(null, 0), done: ["draw" as const] };
    expect(pickPromo(state, ["draw"], now)).toBeNull();
  });
  it("waits between pop-ups and stops after three views", () => {
    const state = parsePromoState(null, 0);
    expect(pickPromo({ ...state, lastAt: now - 1000 }, ["draw"], now)).toBeNull();
    expect(pickPromo({ ...state, shows: { draw: 3 } }, ["draw"], now)).toBeNull();
  });
  it("shows different people different campaigns first", () => {
    expect(pickPromo(parsePromoState(null, 0), ["draw", "survey"], now)).toBe("draw");
    expect(pickPromo(parsePromoState(null, 1), ["draw", "survey"], now)).toBe("survey");
  });
  it("counts down and stops at zero", () => {
    expect(countdown(90_061_000, 0)).toEqual({ days: 1, hours: 1, minutes: 1, seconds: 1 });
    expect(countdown(0, 5000).seconds).toBe(0);
  });
});
