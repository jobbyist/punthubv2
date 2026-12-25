import { describe, expect, it } from "vitest";

import { countWeekAwards, currentStreak, nextStreakTarget, weekStartSast } from "./puntpoints-week";

describe("weekStartSast", () => {
  it("returns Monday 00:00 SAST (Sunday 22:00 UTC)", () => {
    // Saturday 19 Dec 2026, 20:00 UTC = 22:00 SAST.
    expect(weekStartSast(new Date("2026-12-19T20:00:00Z")).toISOString()).toBe(
      "2026-12-13T22:00:00.000Z",
    );
  });

  it("starts a new week at Monday 00:00 SAST", () => {
    expect(weekStartSast(new Date("2026-12-20T21:59:59Z")).toISOString()).toBe(
      "2026-12-13T22:00:00.000Z",
    );
    expect(weekStartSast(new Date("2026-12-20T22:00:00Z")).toISOString()).toBe(
      "2026-12-20T22:00:00.000Z",
    );
  });
});

describe("currentStreak", () => {
  const r = (id: string, result: string, at: string) => ({
    prediction_id: id,
    result,
    settled_at: at,
  });

  it("counts wins back to the last loss and skips voids", () => {
    expect(
      currentStreak([
        r("a", "won", "2026-12-19T18:00:00Z"),
        r("b", "void", "2026-12-19T17:00:00Z"),
        r("c", "won", "2026-12-18T18:00:00Z"),
        r("d", "lost", "2026-12-17T18:00:00Z"),
        r("e", "won", "2026-12-16T18:00:00Z"),
      ]),
    ).toBe(2);
  });

  it("is 0 when the newest settled pick lost or nothing settled", () => {
    expect(
      currentStreak([
        r("a", "lost", "2026-12-19T18:00:00Z"),
        r("b", "won", "2026-12-18T18:00:00Z"),
      ]),
    ).toBe(0);
    expect(currentStreak([])).toBe(0);
  });
});

describe("nextStreakTarget", () => {
  it("points at the next bonus", () => {
    expect(nextStreakTarget(0)).toBe(3);
    expect(nextStreakTarget(3)).toBe(5);
    expect(nextStreakTarget(7)).toBe(10);
    expect(nextStreakTarget(10)).toBeNull();
  });
});

describe("countWeekAwards", () => {
  it("counts lock and scoring awards and caps them", () => {
    const rows = [
      ...Array.from({ length: 12 }, () => ({ rule_code: "pick_locked" })),
      { rule_code: "pick_settled" },
      { rule_code: "pick_upset_bonus" },
    ];
    expect(countWeekAwards(rows)).toEqual({ locks: 10, scoring: 1 });
  });
});
