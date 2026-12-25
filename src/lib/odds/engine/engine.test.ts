import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { STACK_ERROR_KEYS } from "@/components/picks/match-picker";
import { isPolymarketCompetitionEligible } from "@/lib/pfie/markets/competition";
import { flattenStrings } from "@/lib/translations";

import { priceOf, resultChances, sourceOf } from "../prices";
import {
  MARKET_RULES,
  marketBoard,
  marketTargets,
  quoteChance,
  type MarketKey,
  type MarketQuote,
} from "./pricing";
import {
  BOARD,
  boardPrices,
  chance,
  expectedGoals,
  fitRatings,
  scoreGrid,
  teamKey,
} from "./scorelines";

const now = Date.parse("2026-12-24T00:00:00Z");
const quote = (key: MarketKey, mid: number, over: Partial<MarketQuote> = {}): MarketQuote => ({
  key,
  bid: mid - 0.01,
  ask: mid + 0.01,
  bidSize: 500,
  askSize: 500,
  observedAt: new Date(now - 5 * 60_000).toISOString(),
  ...over,
});
const results = [quote("home", 0.5), quote("draw", 0.27), quote("away", 0.23)];

describe("Puntr's own odds", () => {
  const grid = scoreGrid(1.6, 1.1);

  it("prices every market from one set of scorelines, with no margin", () => {
    expect(grid.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 6);
    const prices = boardPrices(grid);
    for (const [market, selections] of Object.entries(BOARD))
      for (const s of selections)
        expect(prices[`${market}:${s}`], `${market}:${s}`).toBeGreaterThan(1);
    const total = ["home", "draw", "away"].reduce((s, o) => s + 1 / prices[`1X2:${o}`]!, 0);
    expect(total).toBeCloseTo(1, 1);
  });

  it("knows outcomes in one match affect each other", () => {
    const home = chance(grid, [{ market: "1X2", selection: "home" }]);
    const over = chance(grid, [{ market: "OU25", selection: "over" }]);
    const both = chance(grid, [
      { market: "1X2", selection: "home" },
      { market: "OU25", selection: "over" },
    ]);
    expect(both).toBeGreaterThan(home * over);
    expect(both).toBeLessThan(Math.min(home, over));
  });
});

describe("clubs with few results", () => {
  const row = (team: string, goalsFor: number, goalsAgainst: number) => ({
    competition: "Scottish Premiership",
    team,
    played: 18,
    goalsFor,
    goalsAgainst,
  });
  const tables = [
    row("Rangers", 37, 15),
    row("Kilmarnock", 24, 38),
    row("Falkirk", 26, 25),
    row("Hibernian", 22, 31),
  ];
  const match = { competition: "Scottish Premiership", home: "Kilmarnock", away: "Rangers" };

  it("are rated from their league table", () => {
    const goals = expectedGoals(fitRatings([], now, undefined, tables), match);
    expect(goals.away).toBeGreaterThan(goals.home * 1.5);
    expect(goals.sample).toBeGreaterThan(8);
  });

  it("do not count a match twice when Puntr also holds its result", () => {
    const result = { ...match, kickoffAt: now - 86_400_000, homeScore: 0, awayScore: 2 };
    const one = fitRatings([result], now, undefined, tables).sample.get("rangers")!;
    const none = fitRatings([], now, undefined, tables).sample.get("rangers")!;
    expect(one - none).toBeLessThan(1);
  });

  it("are treated as lower-division sides when nothing is known, so a favourite is never overpriced", () => {
    const goals = expectedGoals(fitRatings([], now, undefined, tables), {
      ...match,
      home: "Smalltown FC",
    });
    expect(goals.away).toBeGreaterThan(goals.home * 2);
  });

  it("are found under every spelling", () => {
    for (const [a, b] of [
      ["Hull", "Hull City"],
      ["Leeds", "Leeds United"],
      ["Olympique de Marseille", "Marseille"],
      ["RC Strasbourg Alsace", "Strasbourg"],
    ])
      expect(teamKey(a!), a).toBe(teamKey(b!));
    expect(teamKey("Club Brugge")).not.toBe(teamKey("Cercle Brugge KSV"));
    expect(teamKey("Dundee")).not.toBe(teamKey("Dundee United"));
  });
});

describe("Polymarket prices", () => {
  it("are refused when old, wide, thin or one-sided", () => {
    expect(quoteChance(quote("home", 0.5), now)).toBeCloseTo(0.5);
    const old = new Date(now - MARKET_RULES.maxAgeMs - 1000).toISOString();
    expect(quoteChance(quote("home", 0.5, { observedAt: old }), now)).toBeNull();
    expect(quoteChance(quote("home", 0.5, { ask: 0.6 }), now)).toBeNull();
    expect(quoteChance(quote("home", 0.5, { bidSize: 5 }), now)).toBeNull();
    expect(quoteChance(quote("home", 0.5, { ask: null }), now)).toBeNull();
  });

  it("need all three results, adding up to about 100%", () => {
    expect(marketTargets(results, now)).not.toBeNull();
    expect(marketTargets(results.slice(0, 2), now)).toBeNull();
    expect(
      marketTargets([quote("home", 0.7), quote("draw", 0.3), quote("away", 0.3)], now),
    ).toBeNull();
  });

  it("set the result odds, while Puntr fills in the markets Polymarket lacks", () => {
    const board = marketBoard(scoreGrid(1.2, 1.4), marketTargets(results, now)!);
    expect(board.covers).toEqual(["1X2", "DC"]);
    expect(1 / board.prices["1X2:home"]!).toBeCloseTo(0.5, 1);
    expect(board.prices["OU25:over"]).toBeGreaterThan(1);
  });

  it("never apply to the Betway Premiership", () => {
    for (const name of ["Betway Premiership", "Premier Soccer League", "PSL"])
      expect(isPolymarketCompetitionEligible(name), name).toBe(false);
  });
});

describe("what members see", () => {
  const board = {
    prices: { "1X2:home": 2, "1X2:draw": 3.7, "1X2:away": 4.35 },
    covers: ["1X2"],
    pricedAt: "",
  };

  it("shows whole percentages that add up to 100", () => {
    expect(resultChances(board)!.reduce((s, x) => s + x, 0)).toBe(100);
    expect(resultChances({ ...board, prices: { "1X2:home": 2 } })).toBeNull();
  });

  it("says where a price comes from, and shows none when there is none", () => {
    expect(sourceOf(board, "1X2")).toBe("market");
    expect(sourceOf(board, "BTTS")).toBe("puntr");
    expect(priceOf(board, "BTTS", "yes")).toBeNull();
    expect(priceOf(null, "1X2", "home")).toBeNull();
  });

  it.each(["en-ZA", "af"])("has %s copy for every key built from a list", (code) => {
    const path = join(import.meta.dirname, "../../../locales", code, "match.json");
    const copy = flattenStrings(JSON.parse(readFileSync(path, "utf8")));
    const keys = [
      ...STACK_ERROR_KEYS.map((k) => `picker.stackError.${k}`),
      ...Object.keys(BOARD).flatMap((m) => [`picker.tab.${m}`, `market.${m}`]),
      ...["market", "puntr"].map((s) => `picker.source.${s}`),
      ...["close", "slight", "clear"].map((s) => `picker.who.${s}`),
      ...["open", "won", "lost", "void"].map((s) => `picker.record.${s}`),
      ...["separate_one", "separate_other", "separateHint", "stacked", "stackedHint"].map(
        (s) => `picker.mode.${s}`,
      ),
      "picker.btts.yes",
      "picker.btts.no",
      "error.no_price",
    ];
    for (const key of keys) expect(copy[key], key).toBeTruthy();
  });
});
