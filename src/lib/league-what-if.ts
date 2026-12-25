/** "What if it ends 2-1?": the league table with one match decided. Pure; the real table only moves on final results. */
import type { LeagueRow } from "./leagues-data";
import { standing } from "./match/my-picks";
import { scoreModePoints, type Score, type ScoringMode } from "./score-mode";

/** Points for a correct pick in a Puntr scoring league, and the extra one for an upset. Same as `league_scores_range`. */
export const CORRECT_POINTS = 3;
export const UPSET_POINTS = 1;
export const UPSET_ODDS = 2.5;

export type LeagueCall = {
  userId: string;
  /** Simple score leagues. */
  score?: Score;
  /** Puntr scoring leagues: every pick the member has on the match. */
  picks?: readonly { market: string; selection: string; referenceOdds: number | null }[];
};

export function callPoints(call: LeagueCall | undefined, mode: ScoringMode, end: Score): number {
  if (!call) return 0;
  if (mode === "score") return call.score ? scoreModePoints(call.score, end) : 0;
  return (call.picks ?? []).reduce((sum, p) => {
    if (standing(p, end.home, end.away) !== true) return sum;
    return sum + CORRECT_POINTS + ((p.referenceOdds ?? 0) >= UPSET_ODDS ? UPSET_POINTS : 0);
  }, 0);
}

export type WhatIfRow = LeagueRow & { rank: number; was: number; gained: number };

/** Ranked members only, so nobody jumps into the table on a match that has not finished. Ties keep today's order. */
export function whatIf(
  rows: readonly LeagueRow[],
  calls: readonly LeagueCall[],
  mode: ScoringMode,
  end: Score | null,
): WhatIfRow[] {
  const by = new Map(calls.map((c) => [c.userId, c]));
  return rows
    .filter((r) => r.ranked)
    .map((r, i) => ({
      ...r,
      was: i + 1,
      gained: end ? callPoints(by.get(r.user_id), mode, end) : 0,
    }))
    .sort((a, b) => b.points + b.gained - (a.points + a.gained) || a.was - b.was)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

/** Endings worth trying: as it stands, a goal for either side, then what members guessed. At most five. */
export function endingsFor(now: Score | null, guesses: readonly Score[]): Score[] {
  const base = now ?? { home: 0, away: 0 };
  const list: Score[] = now
    ? [base, { home: base.home + 1, away: base.away }, { home: base.home, away: base.away + 1 }]
    : [
        { home: 1, away: 0 },
        { home: 1, away: 1 },
        { home: 0, away: 1 },
      ];
  // A guess that has already been passed (fewer goals than now) can't happen any more.
  const possible = guesses.filter((g) => g.home >= base.home && g.away >= base.away);
  const seen = new Set<string>();
  return [...list, ...possible]
    .filter((s) => {
      const key = `${s.home}-${s.away}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 5);
}

/** The viewer's place and how it moved since last week. Null rank until they are ranked. */
export function placeOf(
  rows: readonly LeagueRow[],
  before: readonly LeagueRow[],
  userId: string,
): { rank: number | null; moved: number | null; leader: LeagueRow | null; gap: number } {
  const ranked = rows.filter((r) => r.ranked);
  const at = ranked.findIndex((r) => r.user_id === userId);
  const old = before.filter((r) => r.ranked).findIndex((r) => r.user_id === userId);
  const leader = ranked[0] ?? null;
  return {
    rank: at < 0 ? null : at + 1,
    moved: at < 0 || old < 0 ? null : old - at,
    leader,
    gap: at < 0 || !leader ? 0 : leader.points - ranked[at]!.points,
  };
}
