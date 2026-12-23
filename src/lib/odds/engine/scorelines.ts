/**
 * Puntr's own odds: team ratings, a grid of scoreline chances, and every market read from that one grid.
 *
 * One grid per match keeps markets consistent with each other (over 2.5 and both teams to score can never disagree)
 * and is what makes same-match combinations (Stacked Picks) priceable: a combination's chance is the sum of the
 * scorelines where every part comes in, never the product of its parts.
 *
 * Pure: no I/O. Tuned and checked on Puntr's stored results, see docs/ODDS.md.
 */

import { normaliseTeam } from "@/lib/pfie/teams";

export interface ResultRow {
  competition: string;
  home: string;
  away: string;
  kickoffAt: number;
  homeScore: number;
  awayScore: number;
}

/** Chance of each score. `grid[h * SIZE + a]`; sums to 1. */
export type Grid = number[];
export const MAX_GOALS = 10;
export const SIZE = MAX_GOALS + 1;

export const RATING = {
  /** Results lose half their weight after this many days. */
  halfLifeDays: 365,
  /** Goals' worth of "average team" mixed into every rating, so a few results cannot make an extreme one. */
  prior: 6,
  /** How far a match's expected goal total may move from its league's average (0 not at all, 1 fully). */
  totalWeight: 0.4,
  /** Matches' worth of the all-league average mixed into each competition's scoring rate. */
  leaguePrior: 30,
  iterations: 12,
  /** Dixon-Coles correction for low scores (more 0-0 and 1-1 than independent goals would give). */
  rho: -0.05,
} as const;

const DAY = 86_400_000;
/** Clubs are compared by Puntr's one canonical name, so "Man Utd" and "Manchester United" share their results. */
const keys = new Map<string, string>();
export function teamKey(name: string): string {
  let key = keys.get(name);
  if (key === undefined) keys.set(name, (key = normaliseTeam(name)));
  return key;
}

export interface Ratings {
  attack: Map<string, number>;
  defence: Map<string, number>;
  /** Weighted results behind each team's rating. */
  sample: Map<string, number>;
  league: Map<string, { home: number; away: number }>;
  average: { home: number; away: number };
}

export function fitRatings(
  rows: readonly ResultRow[],
  asOf: number,
  opts: { halfLifeDays: number; prior: number; leaguePrior: number; iterations: number } = RATING,
): Ratings {
  const used = rows
    .filter((r) => r.kickoffAt < asOf)
    .map((r) => ({
      h: teamKey(r.home),
      a: teamKey(r.away),
      c: r.competition,
      hs: r.homeScore,
      as: r.awayScore,
      w: Math.pow(0.5, (asOf - r.kickoffAt) / DAY / opts.halfLifeDays),
    }));
  let w = 60;
  let gh = 60 * 1.5;
  let ga = 60 * 1.2;
  for (const r of used) {
    w += r.w;
    gh += r.w * r.hs;
    ga += r.w * r.as;
  }
  const average = { home: gh / w, away: ga / w };
  const sums = new Map<string, [number, number, number]>();
  for (const r of used) {
    const s = sums.get(r.c) ?? [0, 0, 0];
    s[0] += r.w;
    s[1] += r.w * r.hs;
    s[2] += r.w * r.as;
    sums.set(r.c, s);
  }
  const league = new Map<string, { home: number; away: number }>();
  for (const [c, [n, h, a]] of sums) {
    const p = opts.leaguePrior;
    league.set(c, {
      home: (h + p * average.home) / (n + p),
      away: (a + p * average.away) / (n + p),
    });
  }
  let attack = new Map<string, number>();
  let defence = new Map<string, number>();
  const sample = new Map<string, number>();
  for (const r of used) {
    sample.set(r.h, (sample.get(r.h) ?? 0) + r.w);
    sample.set(r.a, (sample.get(r.a) ?? 0) + r.w);
  }
  for (let i = 0; i < opts.iterations; i += 1) {
    const num = new Map<string, [number, number, number, number]>();
    const at = (k: string) => {
      const v = num.get(k) ?? [opts.prior, opts.prior, opts.prior, opts.prior];
      num.set(k, v);
      return v;
    };
    for (const r of used) {
      const l = league.get(r.c) as { home: number; away: number };
      const h = at(r.h);
      const a = at(r.a);
      h[0] += r.w * r.hs;
      h[1] += r.w * l.home * (defence.get(r.a) ?? 1);
      a[2] += r.w * r.hs;
      a[3] += r.w * l.home * (attack.get(r.h) ?? 1);
      a[0] += r.w * r.as;
      a[1] += r.w * l.away * (defence.get(r.h) ?? 1);
      h[2] += r.w * r.as;
      h[3] += r.w * l.away * (attack.get(r.a) ?? 1);
    }
    const nextAttack = new Map<string, number>();
    const nextDefence = new Map<string, number>();
    for (const [k, [f, ef, g, eg]] of num) {
      nextAttack.set(k, f / ef);
      nextDefence.set(k, g / eg);
    }
    attack = nextAttack;
    defence = nextDefence;
  }
  return { attack, defence, sample, league, average };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Expected goals for one match. Unknown teams are average teams; an unknown league scores at the overall rate. */
export function expectedGoals(
  r: Ratings,
  match: { competition: string; home: string; away: string },
  totalWeight: number = RATING.totalWeight,
): { home: number; away: number; sample: number } {
  const l = r.league.get(match.competition) ?? r.average;
  const h = teamKey(match.home);
  const a = teamKey(match.away);
  const home = l.home * (r.attack.get(h) ?? 1) * (r.defence.get(a) ?? 1);
  const away = l.away * (r.attack.get(a) ?? 1) * (r.defence.get(h) ?? 1);
  // Who is stronger is well measured by past goals; how many goals fall is much noisier, so the total is held closer
  // to the league's usual number while the balance between the teams is kept.
  const pull = Math.pow((l.home + l.away) / (home + away), 1 - totalWeight);
  return {
    home: clamp(home * pull, 0.2, 4.5),
    away: clamp(away * pull, 0.2, 4.5),
    sample: Math.min(r.sample.get(h) ?? 0, r.sample.get(a) ?? 0),
  };
}

export function scoreGrid(home: number, away: number, rho: number = RATING.rho): Grid {
  const p = (mean: number) => {
    const v = [Math.exp(-mean)];
    for (let g = 1; g <= MAX_GOALS; g += 1) v.push(((v[g - 1] as number) * mean) / g);
    return v;
  };
  const ph = p(home);
  const pa = p(away);
  const grid: Grid = [];
  for (let h = 0; h < SIZE; h += 1)
    for (let a = 0; a < SIZE; a += 1) {
      let k = 1;
      if (h === 0 && a === 0) k = 1 - home * away * rho;
      else if (h === 0 && a === 1) k = 1 + home * rho;
      else if (h === 1 && a === 0) k = 1 + away * rho;
      else if (h === 1 && a === 1) k = 1 - rho;
      grid.push((ph[h] as number) * (pa[a] as number) * Math.max(k, 0));
    }
  return normalise(grid);
}

function normalise(grid: Grid): Grid {
  const total = grid.reduce((s, x) => s + x, 0);
  return grid.map((x) => x / total);
}

/** Does this selection come in at this score? The one definition used for prices and for combinations. */
export function hits(market: string, selection: string, h: number, a: number): boolean {
  switch (`${market}:${selection}`) {
    case "1X2:home":
      return h > a;
    case "1X2:draw":
      return h === a;
    case "1X2:away":
      return h < a;
    case "DC:1X":
      return h >= a;
    case "DC:X2":
      return h <= a;
    case "DC:12":
      return h !== a;
    case "OU25:over":
      return h + a >= 3;
    case "OU25:under":
      return h + a <= 2;
    case "BTTS:yes":
      return h > 0 && a > 0;
    case "BTTS:no":
      return h === 0 || a === 0;
    default:
      return false;
  }
}

/** Chance that every leg comes in. */
export function chance(
  grid: Grid,
  legs: readonly { market: string; selection: string }[],
): number {
  let sum = 0;
  for (let h = 0; h < SIZE; h += 1)
    for (let a = 0; a < SIZE; a += 1)
      if (legs.every((l) => hits(l.market, l.selection, h, a))) sum += grid[h * SIZE + a] as number;
  return sum;
}

/** Chances the grid must reproduce, for example Polymarket's. Each market's list covers every outcome. */
export type Targets = Partial<Record<"1X2" | "OU25" | "BTTS", Record<string, number>>>;

/**
 * Bends a grid until its markets equal the given chances, changing it as little as possible (iterative proportional
 * fitting). This is how a market price and Puntr's scorelines become one set of numbers.
 */
export function fitGrid(start: Grid, targets: Targets, rounds = 60): Grid {
  let grid = normalise(start);
  const markets = Object.entries(targets) as [string, Record<string, number>][];
  for (let i = 0; i < rounds; i += 1) {
    let worst = 0;
    for (const [market, wanted] of markets) {
      const total = Object.values(wanted).reduce((s, x) => s + x, 0);
      const factor = new Map<string, number>();
      for (const [sel, p] of Object.entries(wanted)) {
        const now = chance(grid, [{ market, selection: sel }]);
        const want = p / total;
        worst = Math.max(worst, Math.abs(now - want));
        factor.set(sel, now > 0 ? want / now : 1);
      }
      grid = grid.map((x, idx) => {
        const h = Math.floor(idx / SIZE);
        const a = idx % SIZE;
        for (const [sel, k] of factor) if (hits(market, sel, h, a)) return x * k;
        return x;
      });
    }
    if (worst < 1e-5) break;
  }
  return normalise(grid);
}

export const BOARD: Readonly<Record<"1X2" | "DC" | "OU25" | "BTTS", readonly string[]>> = {
  "1X2": ["home", "draw", "away"],
  DC: ["1X", "X2", "12"],
  OU25: ["over", "under"],
  BTTS: ["yes", "no"],
};

/** Decimal price for a chance: no bookmaker margin, 1.01 to 50 (the range a pick can carry). */
export function toPrice(p: number): number | null {
  if (!Number.isFinite(p) || p <= 0) return null;
  return Math.round(clamp(1 / p, 1.01, 50) * 100) / 100;
}

/** Every market's price from one grid, keyed "1X2:home". */
export function boardPrices(grid: Grid): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [market, selections] of Object.entries(BOARD))
    for (const selection of selections) {
      const price = toPrice(chance(grid, [{ market, selection }]));
      if (price !== null) out[`${market}:${selection}`] = price;
    }
  return out;
}
