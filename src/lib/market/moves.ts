/**
 * Market Moves: how each match's chances have shifted on Polymarket. Pure rules, used by the pricing job (which stores
 * the points) and by every screen that shows a move. The database holds the points; see docs/MARKET_FEATURES.md.
 */
export type Side = "home" | "draw" | "away";
export const SIDES = ["home", "draw", "away"] as const;
export type Chances = [home: number, draw: number, away: number];

/** A shift is shown from this many points. */
export const MOVE_FROM = 2;
export const ALERT_POINTS = [2, 3, 5] as const;
export const ALERTS_A_DAY = 3;

/** The three results in percent, adding up to 100, from decimal odds keyed "1X2:home". */
export function percents(prices: Record<string, number> | null | undefined): Chances | null {
  const raw = SIDES.map((s) => 1 / Number(prices?.[`1X2:${s}`]));
  const total = raw.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(total) || total <= 0) return null;
  return raw.map((x) => Math.round((x / total) * 1000) / 10) as Chances;
}

/** The previous check counts only when it is recent: prices are read every 15 minutes and rewritten within 45. */
const PREVIOUS_CHECK_MS = 50 * 60_000;

export interface TickRow {
  id: string;
  now: Chances | null;
  before: Chances | null;
}
export const tickRow = (
  id: string,
  prices: Record<string, number>,
  before: Record<string, number> | null | undefined,
  beforeAt: string | null | undefined,
  now: number,
): TickRow => ({
  id,
  now: percents(prices),
  before: beforeAt && now - Date.parse(beforeAt) <= PREVIOUS_CHECK_MS ? percents(before) : null,
});

/** One stored price: seconds since 1970, then home, draw and away in percent. */
export type Point = [at: number, home: number, draw: number, away: number];

export interface MatchMoves {
  id: string;
  competition: string;
  home: string;
  away: string;
  kickoff_at: string;
  series: Point[];
  own: Chances | null;
  crowd: Record<Side, number> & { members: number; ai: number };
}

export type MoveWindow = "open" | "day";

export interface Move {
  match: MatchMoves;
  side: Side;
  /** Whole percentages, so "42% to 45%" always reads as "up 3". */
  was: number;
  now: number;
  points: number;
  /** Puntr's own chance for the same result. */
  own: number | null;
}

const at = (p: Point, i: number) => p[i + 1] as number;

/** The result that shifted most, since prices opened or over the last 24 hours. */
export function moveOf(match: MatchMoves, window: MoveWindow, nowMs: number): Move | null {
  const last = match.series.at(-1);
  if (!last) return null;
  const since = nowMs / 1000 - 86_400;
  const from =
    window === "open"
      ? match.series[0]!
      : (match.series.filter((p) => p[0] <= since).at(-1) ?? match.series[0]!);
  const moves = SIDES.map((side, i) => {
    const was = Math.round(at(from, i));
    const now = Math.round(at(last, i));
    const own = match.own?.[i];
    return {
      match,
      side,
      was,
      now,
      points: now - was,
      own: own === undefined ? null : Math.round(own),
    };
  });
  // The bigger shift wins; between equals, the one that went up, then a team before the draw.
  return moves.sort(
    (a, b) =>
      Math.abs(b.points) - Math.abs(a.points) ||
      b.points - a.points ||
      Number(a.side === "draw") - Number(b.side === "draw"),
  )[0]!;
}

/** Every match that has shifted enough to list, biggest first, then the next to kick off. */
export function listMoves(
  matches: readonly MatchMoves[],
  window: MoveWindow,
  nowMs: number,
): Move[] {
  return matches
    .map((m) => moveOf(m, window, nowMs))
    .filter((m): m is Move => m !== null && Math.abs(m.points) >= MOVE_FROM)
    .sort(
      (a, b) =>
        Math.abs(b.points) - Math.abs(a.points) ||
        Date.parse(a.match.kickoff_at) - Date.parse(b.match.kickoff_at),
    );
}

/** The most-picked result and how many of all picks it has, or null before the first pick. */
export function crowdTop(
  crowd: MatchMoves["crowd"],
): { side: Side | null; picks: number; total: number } | null {
  const total = crowd.home + crowd.draw + crowd.away;
  if (!total) return null;
  const picks = Math.max(crowd.home, crowd.draw, crowd.away);
  const top = SIDES.filter((s) => crowd[s] === picks);
  return { side: top.length === 1 ? top[0]! : null, picks, total };
}

/** A 30-point stretch of the line that holds the shift and Puntr's own chance: whole fives, never off the scale. */
export function trackRange(values: readonly number[]): [from: number, to: number] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = Math.max(30, Math.ceil((high - low + 6) / 10) * 10);
  const from = Math.max(0, Math.min(100 - span, 5 * Math.round(((low + high) / 2 - span / 2) / 5)));
  return [from, from + span];
}
