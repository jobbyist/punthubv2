/**
 * Puntr estimates: odds for every market from two numbers, how many goals each side is expected to score.
 *
 * Goals are treated as independent Poisson counts, which gives a chance to every scoreline. Those chances are then
 * scaled so that home, draw and away match the best available match-result chances (Polymarket first, then Puntr's
 * match model). Every other market is a sum over the same scorelines, so no two markets can contradict each other.
 * There is no margin: odds are simply 1 divided by the chance. Pure and tested; nothing here places or prices a bet.
 */
export type ResultChances = { home: number; draw: number; away: number };
export type ExpectedGoals = { home: number; away: number };

export type OddsMarketKey = "1X2" | "DC" | "OU15" | "OU25" | "OU35" | "BTTS" | "CS";
export type OddsSource = "polymarket" | "puntr";
export type Price = { p: number; odds: number };
export type MarketPrices = { source: OddsSource; prices: Record<string, Price> };
export type FixtureOdds = {
  markets: Partial<Record<OddsMarketKey, MarketPrices>>;
  expectedGoals: ExpectedGoals | null;
  /** What the estimate rests on: the match model, market prices, or league tables. */
  basis: "model" | "market" | "table" | null;
  updatedAt: string | null;
};

const MAX_GOALS = 9;
/** Exact scores offered: 0-0 to 4-4. Anything beyond is "any other score". */
export const SCORE_LIMIT = 4;
export const MIN_ODDS = 1.01;
export const MAX_ODDS = 50;

/** Low scores are slightly more level than independent goals suggest (the Dixon and Coles adjustment). */
const LEVEL_SCORES = -0.04;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function poisson(lambda: number): number[] {
  const out = [Math.exp(-lambda)];
  for (let k = 1; k <= MAX_GOALS; k += 1) out.push((out[k - 1]! * lambda) / k);
  return out;
}

export function toPrice(p: number): Price {
  const chance = clamp(p, 0, 1);
  const raw = chance > 0 ? 1 / chance : MAX_ODDS;
  return { p: chance, odds: Math.round(clamp(raw, MIN_ODDS, MAX_ODDS) * 100) / 100 };
}

export function normaliseChances(c: ResultChances): ResultChances | null {
  const total = c.home + c.draw + c.away;
  if (![c.home, c.draw, c.away].every((n) => Number.isFinite(n) && n > 0) || total <= 0)
    return null;
  return { home: c.home / total, draw: c.draw / total, away: c.away / total };
}

function levelScores(h: number, a: number, lh: number, la: number): number {
  if (h > 1 || a > 1) return 1;
  if (h === 0 && a === 0) return 1 - lh * la * LEVEL_SCORES;
  if (h === 1 && a === 1) return 1 - LEVEL_SCORES;
  return 1 + (h === 0 ? lh : la) * LEVEL_SCORES;
}

/** Chance of every scoreline, `grid[home][away]`, scaled to `target` when given. */
export function scoreGrid(goals: ExpectedGoals, target?: ResultChances | null): number[][] {
  const lh = clamp(goals.home, 0.15, 5);
  const la = clamp(goals.away, 0.15, 5);
  const a = poisson(la);
  const grid = poisson(lh).map((ph, i) => a.map((pa, j) => ph * pa * levelScores(i, j, lh, la)));
  const sums = resultFrom(grid);
  const total = sums.home + sums.draw + sums.away;
  const goal = target ?? {
    home: sums.home / total,
    draw: sums.draw / total,
    away: sums.away / total,
  };
  return grid.map((row, i) =>
    row.map((p, j) => {
      const k = i > j ? "home" : i < j ? "away" : "draw";
      return (p * goal[k]) / sums[k];
    }),
  );
}

function sum(grid: number[][], test: (h: number, a: number) => boolean): number {
  let t = 0;
  grid.forEach((row, h) => row.forEach((p, a) => (t += test(h, a) ? p : 0)));
  return t;
}

export const resultFrom = (grid: number[][]): ResultChances => ({
  home: sum(grid, (h, a) => h > a),
  draw: sum(grid, (h, a) => h === a),
  away: sum(grid, (h, a) => h < a),
});

/** Every market from one grid of scorelines. */
export function marketsFrom(grid: number[][]): Record<OddsMarketKey, Record<string, Price>> {
  const r = resultFrom(grid);
  const over = (line: number) => sum(grid, (h, a) => h + a > line);
  const ou = (line: number) => ({ over: toPrice(over(line)), under: toPrice(1 - over(line)) });
  const both = sum(grid, (h, a) => h > 0 && a > 0);
  const scores: Record<string, Price> = {};
  for (let h = 0; h <= SCORE_LIMIT; h += 1)
    for (let a = 0; a <= SCORE_LIMIT; a += 1) scores[`${h}-${a}`] = toPrice(grid[h]![a]!);
  return {
    "1X2": { home: toPrice(r.home), draw: toPrice(r.draw), away: toPrice(r.away) },
    DC: {
      "1X": toPrice(r.home + r.draw),
      X2: toPrice(r.draw + r.away),
      "12": toPrice(r.home + r.away),
    },
    OU15: ou(1.5),
    OU25: ou(2.5),
    OU35: ou(3.5),
    BTTS: { yes: toPrice(both), no: toPrice(1 - both) },
    CS: scores,
  };
}

/**
 * Expected goals that best explain a set of match-result chances, when only prices are known. Searches a small grid
 * of totals and splits; the total leans towards the football average, because result prices say little about it.
 */
export function goalsFromChances(target: ResultChances): ExpectedGoals {
  let best: ExpectedGoals = { home: 1.4, away: 1.15 };
  let score = Infinity;
  for (let total = 1.8; total <= 3.6; total += 0.1)
    for (let share = 0.1; share <= 0.9; share += 0.02) {
      const goals = { home: total * share, away: total * (1 - share) };
      const h = poisson(goals.home);
      const a = poisson(goals.away);
      const r = resultFrom(h.map((ph) => a.map((pa) => ph * pa)));
      const miss =
        (r.home - target.home) ** 2 +
        (r.draw - target.draw) ** 2 +
        (r.away - target.away) ** 2 +
        0.0004 * (total - 2.6) ** 2;
      if (miss < score) {
        score = miss;
        best = goals;
      }
    }
  return { home: Math.round(best.home * 100) / 100, away: Math.round(best.away * 100) / 100 };
}

export type TableLine = { played: number; goals_for: number; goals_against: number };

/*
 * These numbers and LEVEL_SCORES were set on 24 December 2026 against Polymarket's match-result prices for 47 matches in five
 * leagues: no lean towards home or away, and about 7 points off on average for a win and 2 for a draw.
 */
/** Home sides score about 1.08 times and concede about 0.94 times their usual rate. */
const HOME_FOR = 1.08;
const HOME_AGAINST = 0.94;
/** Matches a team needs before its table line says anything; early lines are pulled towards the average. */
const PRIOR_MATCHES = 8;

/** Expected goals from a league table: each side's attack against the other's defence. */
export function goalsFromTable(
  home: TableLine,
  away: TableLine,
  table: readonly TableLine[],
): ExpectedGoals | null {
  const played = table.reduce((n, r) => n + r.played, 0);
  const scored = table.reduce((n, r) => n + r.goals_for, 0);
  if (played < 20 || scored <= 0 || home.played < 3 || away.played < 3) return null;
  const avg = scored / played;
  const rate = (goals: number, n: number) =>
    (goals + avg * PRIOR_MATCHES) / (n + PRIOR_MATCHES) / avg;
  const r2 = (n: number) => Math.round(clamp(n, 0.3, 4) * 100) / 100;
  return {
    home: r2(
      avg * HOME_FOR * rate(home.goals_for, home.played) * rate(away.goals_against, away.played),
    ),
    away: r2(
      avg *
        HOME_AGAINST *
        rate(away.goals_for, away.played) *
        rate(home.goals_against, home.played),
    ),
  };
}

export type OddsInputs = {
  /** Polymarket chances per market, by selection. A market is used only when complete. */
  polymarket?: Partial<Record<"1X2" | "OU15" | "OU25" | "OU35" | "BTTS", Record<string, number>>>;
  model?: { chances: ResultChances; goals: ExpectedGoals } | null;
  table?: ExpectedGoals | null;
  updatedAt?: string | null;
};

const NEEDS = {
  "1X2": ["home", "draw", "away"],
  OU15: ["over", "under"],
  OU25: ["over", "under"],
  OU35: ["over", "under"],
  BTTS: ["yes", "no"],
} as const;

/** Polymarket where it has a full market, a Puntr estimate for everything else. Null when nothing is known. */
export function fixtureOdds(input: OddsInputs): FixtureOdds | null {
  const market: Partial<Record<OddsMarketKey, Record<string, Price>>> = {};
  for (const key of Object.keys(NEEDS) as (keyof typeof NEEDS)[]) {
    const raw = input.polymarket?.[key];
    const need = NEEDS[key];
    if (!raw || !need.every((s) => Number.isFinite(raw[s]) && raw[s]! > 0 && raw[s]! < 1)) continue;
    const total = need.reduce((n, s) => n + raw[s]!, 0);
    // A complete market adds up to about 1. Far off means one side is out of date, so it is not used.
    if (total < 0.9 || total > 1.12) continue;
    market[key] = Object.fromEntries(need.map((s) => [s, toPrice(raw[s]! / total)]));
  }
  const live = market["1X2"];
  const fromMarket = live
    ? { home: live["home"]!.p, draw: live["draw"]!.p, away: live["away"]!.p }
    : null;
  const modelled = input.model ? normaliseChances(input.model.chances) : null;
  const goals =
    input.model?.goals ?? (fromMarket ? goalsFromChances(fromMarket) : (input.table ?? null));
  if (!goals) return null;
  const estimate = marketsFrom(scoreGrid(goals, fromMarket ?? modelled));
  const markets: FixtureOdds["markets"] = {};
  for (const key of Object.keys(estimate) as OddsMarketKey[])
    markets[key] = market[key]
      ? { source: "polymarket", prices: market[key] }
      : { source: "puntr", prices: estimate[key] };
  // Double chance is the same information as a Polymarket match result, so it carries that source.
  if (fromMarket) markets["DC"] = { source: "polymarket", prices: estimate["DC"] };
  return {
    markets,
    expectedGoals: goals,
    basis: input.model ? "model" : fromMarket ? "market" : "table",
    updatedAt: input.updatedAt ?? null,
  };
}

/** Combined odds and chance for picks on different matches. Null if any pick has no price. */
export function combine(prices: readonly (Price | null | undefined)[]): Price | null {
  if (!prices.length || prices.some((p) => !p)) return null;
  const p = prices.reduce((n, x) => n * x!.p, 1);
  const o = prices.reduce((n, x) => n * x!.odds, 1);
  return { p, odds: Math.round(o * 100) / 100 };
}
