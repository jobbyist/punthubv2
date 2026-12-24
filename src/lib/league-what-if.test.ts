import { describe, expect, it } from "vitest";

import { callPoints, endingsFor, placeOf, whatIf } from "./league-what-if";
import type { LeagueRow } from "./leagues-data";

const row = (id: string, points: number, ranked = true): LeagueRow => ({
  user_id: id,
  username: id,
  avatar_url: null,
  picks_settled: 5,
  correct: 2,
  points,
  accuracy: 40,
  ranked,
});
const table = [row("lerato", 21), row("sipho", 20), row("me", 19), row("new", 30, false)];

describe("what if", () => {
  it("scores a simple score league 3, 2 or 1", () => {
    const calls = [
      { userId: "lerato", score: { home: 1, away: 1 } },
      { userId: "me", score: { home: 2, away: 1 } },
      { userId: "sipho", score: { home: 1, away: 0 } },
    ];
    const t = whatIf(table, calls, "score", { home: 2, away: 1 });
    expect(t.map((r) => [r.user_id, r.points + r.gained, r.was])).toEqual([
      ["sipho", 22, 2],
      ["me", 22, 3],
      ["lerato", 21, 1],
    ]);
  });
  it("scores a Puntr league 3 a pick, one more for an upset, and leaves unranked members out", () => {
    const picks = [
      { market: "1X2", selection: "home", referenceOdds: 2.6 },
      { market: "BTTS", selection: "yes", referenceOdds: 1.8 },
      { market: "OU25", selection: "under", referenceOdds: 1.9 },
    ];
    expect(callPoints({ userId: "me", picks }, "markets", { home: 2, away: 1 })).toBe(7);
    expect(callPoints(undefined, "markets", { home: 2, away: 1 })).toBe(0);
    expect(whatIf(table, [], "markets", null)).toHaveLength(3);
  });
  it("offers endings that can still happen", () => {
    const e = endingsFor({ home: 1, away: 1 }, [
      { home: 1, away: 0 },
      { home: 3, away: 1 },
      { home: 2, away: 1 },
    ]);
    expect(e.map((s) => `${s.home}-${s.away}`)).toEqual(["1-1", "2-1", "1-2", "3-1"]);
    expect(endingsFor(null, [])).toHaveLength(3);
  });
  it("finds the viewer's place and move", () => {
    expect(
      placeOf(table, [row("sipho", 9), row("lerato", 8), row("a", 7), row("me", 6)], "me"),
    ).toMatchObject({
      rank: 3,
      moved: 1,
      gap: 2,
    });
    expect(placeOf(table, [], "new")).toMatchObject({ rank: null, moved: null });
  });
});
