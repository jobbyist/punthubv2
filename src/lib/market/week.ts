import type { Side } from "@/lib/market/moves";

/** Puntr v the market: one week of matches, Tuesday to Monday, and who called each result. */
export interface WeekMatch {
  id: string;
  home: string;
  away: string;
  competition: string;
  kickoff_at: string;
  home_score: number;
  away_score: number;
  result: Side;
  market: Side | null;
  model: Side | null;
  /** Null when the community was split. */
  community: Side | null;
}
export interface Week {
  start: string;
  end: string;
  matches: number;
  market: number;
  model: number;
  community: number;
  members: number;
  ai: number;
  rows: WeekMatch[];
}

export const SIDES_OF_THE_WEEK = ["market", "model", "community"] as const;
export type Caller = (typeof SIDES_OF_THE_WEEK)[number];

/** Who called the most results, or "level" when two or more share the top. */
export function weekWinner(week: Pick<Week, Caller>): Caller | "level" {
  const best = Math.max(...SIDES_OF_THE_WEEK.map((c) => week[c]));
  const top = SIDES_OF_THE_WEEK.filter((c) => week[c] === best);
  return top.length === 1 ? top[0]! : "level";
}

export const wasRight = (m: WeekMatch, c: Caller): boolean => m[c] === m.result;

/** Matches where the three did not agree, the ones only one of them got right first. */
export function disagreements(week: Week): WeekMatch[] {
  const right = (m: WeekMatch) => SIDES_OF_THE_WEEK.filter((c) => wasRight(m, c)).length;
  const order = [1, 2, 0];
  return week.rows
    .filter((m) => new Set(SIDES_OF_THE_WEEK.map((c) => m[c])).size > 1)
    .sort(
      (a, b) =>
        order.indexOf(right(a)) - order.indexOf(right(b)) ||
        Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at),
    );
}

/** A side of the match as its team, or null for a draw or a split. */
export const teamOf = (m: { home: string; away: string }, side: Side | null): string | null =>
  side === "home" ? m.home : side === "away" ? m.away : null;

/** The Tuesday that started the last finished week, from a South African calendar day ("2027-01-05" gives "2026-12-29"). */
export function lastFullWeek(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  const sinceTuesday = (d.getUTCDay() + 5) % 7;
  d.setUTCDate(d.getUTCDate() - sinceTuesday - 7);
  return d.toISOString().slice(0, 10);
}
