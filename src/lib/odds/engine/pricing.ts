/**
 * Turns the two sources into one set of prices per match. Polymarket leads wherever its price is good enough; Puntr's
 * scorelines fill in everything else, bent to agree with the market. Pure: the job in `job.server.ts` does the I/O.
 */
import { boardPrices, chance, fitGrid, type Grid, type Targets } from "./scorelines";

export const ODDS_VERSION = "puntr-odds-1";

/** What a Polymarket price needs before it may set a pick's odds. */
export const MARKET_RULES = {
  maxAgeMs: 60 * 60_000,
  maxSpread: 0.06,
  /** A price is only trusted when real money is waiting on both sides (US dollars). */
  minBookUsd: 10,
  /** The three results are priced separately and must add up to about 100%. */
  resultTotal: [0.94, 1.06] as const,
  minChance: 0.02,
  maxChance: 0.98,
} as const;

export type MarketKey = "home" | "draw" | "away" | "btts" | "over_2_5";

export interface MarketQuote {
  key: MarketKey;
  bid: number | null;
  bidSize: number | null;
  ask: number | null;
  askSize: number | null;
  observedAt: string;
}

/** The chance a quote stands for (halfway between buyers and sellers), or null when the quote is not good enough. */
export function quoteChance(q: MarketQuote, now: number): number | null {
  const { bid, ask, bidSize, askSize } = q;
  if (bid === null || ask === null || bidSize === null || askSize === null) return null;
  const age = now - Date.parse(q.observedAt);
  if (!Number.isFinite(age) || age > MARKET_RULES.maxAgeMs || age < -5 * 60_000) return null;
  if (bid > ask || ask - bid > MARKET_RULES.maxSpread + 1e-9) return null;
  if (bid * bidSize < MARKET_RULES.minBookUsd || ask * askSize < MARKET_RULES.minBookUsd)
    return null;
  const mid = (bid + ask) / 2;
  return mid >= MARKET_RULES.minChance && mid <= MARKET_RULES.maxChance ? mid : null;
}

/** The chances the market sets. Results need all three; without them nothing is taken from the market. */
export function marketTargets(quotes: readonly MarketQuote[], now: number): Targets | null {
  const p = new Map<MarketKey, number>();
  for (const q of quotes) {
    const value = quoteChance(q, now);
    if (value !== null) p.set(q.key, value);
  }
  const home = p.get("home");
  const draw = p.get("draw");
  const away = p.get("away");
  if (home === undefined || draw === undefined || away === undefined) return null;
  const total = home + draw + away;
  if (total < MARKET_RULES.resultTotal[0] || total > MARKET_RULES.resultTotal[1]) return null;
  const targets: Targets = { "1X2": { home, draw, away } };
  const over = p.get("over_2_5");
  const btts = p.get("btts");
  if (over !== undefined) targets.OU25 = { over, under: 1 - over };
  if (btts !== undefined) targets.BTTS = { yes: btts, no: 1 - btts };
  return targets;
}

export interface MarketBoard {
  grid: Grid;
  prices: Record<string, number>;
  /** Markets whose price is Polymarket's own. Double chance follows from the result. */
  covers: string[];
}

/** Largest gap allowed between the fitted grid and the market before the extra markets are dropped. */
const FIT_TOLERANCE = 0.004;

export function marketBoard(own: Grid, targets: Targets): MarketBoard {
  const attempt = (t: Targets): MarketBoard | null => {
    const grid = fitGrid(own, t);
    for (const [market, wanted] of Object.entries(t)) {
      const total = Object.values(wanted).reduce((s, x) => s + x, 0);
      for (const [selection, p] of Object.entries(wanted))
        if (Math.abs(chance(grid, [{ market, selection }]) - p / total) > FIT_TOLERANCE)
          return null;
    }
    return {
      grid,
      prices: boardPrices(grid),
      covers: ["1X2", "DC", ...(t.OU25 ? ["OU25"] : []), ...(t.BTTS ? ["BTTS"] : [])],
    };
  };
  // Prices from different markets can contradict each other; the match result is then kept on its own.
  return (
    attempt(targets) ??
    attempt({ "1X2": targets["1X2"] as Record<string, number> }) ?? {
      grid: own,
      prices: boardPrices(own),
      covers: [],
    }
  );
}
