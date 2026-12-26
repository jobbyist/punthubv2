import { describe, expect, it } from "vitest";

import { callResult, monthBefore, record, signedAverage, signedPoints } from "./beat";
import { disagreements, lastFullWeek, teamOf, weekWinner, type Week, type WeekMatch } from "./week";

describe("Beat the market numbers", () => {
  it("rounds to whole points and keeps the word and the number together", () => {
    expect([2.6, 0.4, -0.4, -1.5].map(signedPoints)).toEqual(["+3", "0", "0", "−1"]);
    expect([2.6, 0.4, -2].map(callResult)).toEqual(["ahead", "level", "behind"]);
    expect([1.44, -0.62, 0.04].map(signedAverage)).toEqual(["+1.4", "−0.6", "0.0"]);
  });
  it("sums up the last ten calls, oldest first", () => {
    const calls = [3, 1, -2, 0.2].map((points) => ({ points }));
    expect(record(calls)).toEqual({ points: [0, -2, 1, 3], ahead: 2, average: 0.55 });
    expect(record([])).toEqual({ points: [], ahead: 0, average: 0 });
    expect(record(Array.from({ length: 14 }, () => ({ points: 1 }))).points).toHaveLength(10);
  });
  it("finds the month before", () => {
    expect(monthBefore("2027-01-01")).toBe("2026-12-01");
    expect(monthBefore("2027-10-01")).toBe("2027-09-01");
  });
});

const match = (id: string, extra: Partial<WeekMatch>): WeekMatch => ({
  id,
  home: "Marula Stars",
  away: "Savanna Town",
  competition: "Premier League",
  kickoff_at: "2026-12-30T17:00:00Z",
  home_score: 2,
  away_score: 1,
  result: "home",
  market: "home",
  model: "home",
  community: "home",
  ...extra,
});
const week = (rows: WeekMatch[]): Week => ({
  start: "2026-12-29",
  end: "2027-01-04",
  matches: rows.length,
  market: 0,
  model: 0,
  community: 0,
  members: 0,
  ai: 0,
  rows,
});

describe("Puntr v the market", () => {
  it("names the winner, or nobody when the top is shared", () => {
    expect(weekWinner({ market: 14, model: 12, community: 11 })).toBe("market");
    expect(weekWinner({ market: 12, model: 12, community: 11 })).toBe("level");
  });
  it("lists only the matches they disagreed on, lone right calls first", () => {
    const rows = [
      match("same", {}),
      match("two", { model: "away" }),
      match("one", { market: "away", model: "draw" }),
      match("none", { market: "away", model: "away", community: null }),
    ];
    expect(disagreements(week(rows)).map((m) => m.id)).toEqual(["one", "two", "none"]);
  });
  it("turns a side into a team", () => {
    expect(teamOf(match("a", {}), "away")).toBe("Savanna Town");
    expect(teamOf(match("a", {}), "draw")).toBeNull();
  });
  it("finds the last full week, Tuesday to Monday", () => {
    expect(lastFullWeek("2027-01-05")).toBe("2026-12-29");
    expect(lastFullWeek("2027-01-04")).toBe("2026-12-22");
    expect(lastFullWeek("2027-01-07")).toBe("2026-12-29");
  });
});
