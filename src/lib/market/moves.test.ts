import { describe, expect, it } from "vitest";

import {
  crowdTop,
  listMoves,
  moveOf,
  percents,
  tickRow,
  trackRange,
  type MatchMoves,
  type Point,
} from "./moves";

const NOW = Date.parse("2026-12-26T10:00:00Z");
const hours = (n: number) => Math.round(NOW / 1000 - n * 3600);
const match = (series: Point[], extra: Partial<MatchMoves> = {}): MatchMoves => ({
  id: "f1",
  competition: "Premier League",
  home: "Marula Stars",
  away: "Savanna Town",
  kickoff_at: "2026-12-27T14:30:00Z",
  series,
  own: [45.4, 28, 26.6],
  crowd: { home: 0, draw: 0, away: 0, members: 0, ai: 0 },
  ...extra,
});

describe("percents", () => {
  it("adds up to 100 and needs all three results", () => {
    expect(percents({ "1X2:home": 2, "1X2:draw": 4, "1X2:away": 4 })).toEqual([50, 25, 25]);
    expect(percents({ "1X2:home": 2, "1X2:draw": 4 })).toBeNull();
    expect(percents(null)).toBeNull();
  });
});

describe("tickRow", () => {
  const prices = { "1X2:home": 2, "1X2:draw": 4, "1X2:away": 4 };
  it("ignores a previous check that is missing or old", () => {
    const ago = (m: number) => new Date(NOW - m * 60_000).toISOString();
    expect(tickRow("a", prices, prices, ago(15), NOW).before).toEqual([50, 25, 25]);
    expect(tickRow("a", prices, prices, ago(51), NOW).before).toBeNull();
    expect(tickRow("a", prices, null, null, NOW).before).toBeNull();
  });
});

describe("moveOf", () => {
  const series: Point[] = [
    [hours(100), 41.5, 28, 30.5],
    [hours(30), 44, 27, 29],
    [hours(2), 45.2, 27, 27.8],
  ];
  it("measures from the opening price or from a day ago", () => {
    expect(moveOf(match(series), "open", NOW)).toMatchObject({
      side: "home",
      was: 42,
      now: 45,
      points: 3,
      own: 45,
    });
    expect(moveOf(match(series), "day", NOW)).toMatchObject({ was: 44, now: 45, points: 1 });
  });
  it("uses the opening price when a match has been priced for less than a day", () => {
    expect(moveOf(match([[hours(3), 50, 25, 25]]), "day", NOW)?.points).toBe(0);
  });
  it("prefers the result that went up when two shifts are the same size", () => {
    const m = match([
      [hours(9), 50, 25, 25],
      [hours(1), 47, 25, 28],
    ]);
    expect(moveOf(m, "open", NOW)).toMatchObject({ side: "away", points: 3 });
  });
  it("has nothing to say without a price", () => {
    expect(moveOf(match([]), "open", NOW)).toBeNull();
  });
});

describe("listMoves", () => {
  it("lists shifts of 2 points or more, biggest first", () => {
    const shift = (id: string, to: number) =>
      match(
        [
          [hours(9), 50, 25, 25],
          [hours(1), to, 25, 75 - to],
        ],
        { id },
      );
    const ids = listMoves([shift("a", 51), shift("b", 52), shift("c", 45)], "open", NOW);
    expect(ids.map((m) => m.match.id)).toEqual(["c", "b"]);
  });
});

describe("crowdTop", () => {
  const crowd = (home: number, draw: number, away: number) => ({
    home,
    draw,
    away,
    members: 1,
    ai: 0,
  });
  it("names the most-picked result, or none when it is level", () => {
    expect(crowdTop(crowd(6, 0, 1))).toEqual({ side: "home", picks: 6, total: 7 });
    expect(crowdTop(crowd(2, 0, 2))).toEqual({ side: null, picks: 2, total: 4 });
    expect(crowdTop(crowd(0, 0, 0))).toBeNull();
  });
});

describe("trackRange", () => {
  it("keeps every value inside a stretch that stays between 0 and 100", () => {
    for (const values of [
      [42, 45, 45],
      [2, 5],
      [97, 99],
      [63, 66, 24],
      [10, 90],
    ]) {
      const [from, to] = trackRange(values);
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeLessThanOrEqual(100);
      expect(Math.min(...values)).toBeGreaterThanOrEqual(from);
      expect(Math.max(...values)).toBeLessThanOrEqual(to);
    }
    expect(trackRange([42, 45, 45])).toEqual([30, 60]);
  });
});
