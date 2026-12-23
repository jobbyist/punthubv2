import { describe, expect, it } from "vitest";

import {
  combine,
  fixtureOdds,
  goalsFromChances,
  goalsFromTable,
  marketsFrom,
  scoreGrid,
} from "./fair";

const spurs = {
  chances: { home: 0.477, draw: 0.251, away: 0.271 },
  goals: { home: 1.57, away: 1.12 },
};

describe("Puntr estimates", () => {
  it("adds up to 1 in every market and agrees across markets", () => {
    const m = marketsFrom(scoreGrid(spurs.goals, { home: 0.4775, draw: 0.2513, away: 0.2712 }));
    const total = (k: "1X2" | "OU25" | "BTTS") => Object.values(m[k]).reduce((n, p) => n + p.p, 0);
    expect(total("1X2")).toBeCloseTo(1, 6);
    expect(total("OU25")).toBeCloseTo(1, 6);
    expect(m["1X2"]["home"]!.p).toBeCloseTo(0.4775, 6);
    expect(m.DC["1X"]!.p).toBeCloseTo(m["1X2"]["home"]!.p + m["1X2"]["draw"]!.p, 6);
    expect(m.OU15["over"]!.p).toBeGreaterThan(m.OU25["over"]!.p);
    expect(m.OU25["over"]!.p).toBeGreaterThan(m.OU35["over"]!.p);
  });

  it("matches the worked Spurs v Bournemouth example", () => {
    const o = fixtureOdds({ model: spurs })!;
    expect(o.basis).toBe("model");
    expect(o.markets.CS!.prices["1-1"]!.p).toBeCloseTo(0.119, 1);
    const best = Object.entries(o.markets.CS!.prices).sort((a, b) => b[1].p - a[1].p)[0]![0];
    expect(best).toBe("1-1");
    expect(o.markets.BTTS!.prices["yes"]!.p).toBeCloseTo(0.53, 1);
  });

  it("puts Polymarket first and fits the estimates to it", () => {
    const o = fixtureOdds({
      model: spurs,
      polymarket: {
        "1X2": { home: 0.425, draw: 0.275, away: 0.295 },
        OU25: { over: 0.55, under: 0.2 },
      },
    })!;
    expect(o.markets["1X2"]!.source).toBe("polymarket");
    expect(o.markets["1X2"]!.prices["home"]!.odds).toBe(2.34);
    expect(o.markets.CS!.source).toBe("puntr");
    // An incomplete-looking market is not used.
    expect(o.markets.OU25!.source).toBe("puntr");
    const cs = Object.entries(o.markets.CS!.prices);
    const homeScores = cs
      .filter(([k]) => Number(k[0]) > Number(k[2]))
      .reduce((n, [, p]) => n + p.p, 0);
    expect(homeScores).toBeLessThan(0.43);
  });

  it("finds goals from prices alone", () => {
    const strong = goalsFromChances({ home: 0.7, draw: 0.19, away: 0.11 });
    expect(strong.home).toBeGreaterThan(strong.away + 0.9);
    const even = goalsFromChances({ home: 0.365, draw: 0.27, away: 0.365 });
    expect(Math.abs(even.home - even.away)).toBeLessThan(0.12);
  });

  it("uses a league table only once there is enough of it", () => {
    const line = (played: number, gf: number, ga: number) => ({
      played,
      goals_for: gf,
      goals_against: ga,
    });
    const table = [line(12, 26, 8), line(12, 9, 24), line(12, 15, 16), line(12, 14, 16)];
    const g = goalsFromTable(table[0]!, table[1]!, table)!;
    expect(g.home).toBeGreaterThan(1.8);
    expect(g.away).toBeLessThan(1);
    expect(goalsFromTable(line(2, 4, 1), table[1]!, table)).toBeNull();
    expect(fixtureOdds({ table: g })!.basis).toBe("table");
  });

  it("says nothing when it knows nothing", () => {
    expect(fixtureOdds({})).toBeNull();
    expect(combine([{ p: 0.5, odds: 2 }, null])).toBeNull();
    expect(
      combine([
        { p: 0.5, odds: 2 },
        { p: 0.4, odds: 2.5 },
      ]),
    ).toEqual({ p: 0.2, odds: 5 });
  });
});
