import type { FinishedRow } from "./form";

/**
 * Puntr's goals method (Deep Analytics). Deterministic and testable: no AI calculates or changes any figure.
 *
 * 1. Take each side's last 10 recorded results before kick-off (at least 5 each, or there is no reading).
 * 2. Expected goals = the average of one side's scoring and the other's conceding, plus a small home adjustment.
 * 3. Independent Poisson scorelines give home, draw and away weights. The Algorithmic Read is the heaviest one,
 *    unless the top two are within `EVEN_GAP`.
 * 4. Confidence Score (0 to 100) = 70% separation between the top two + 30% number of results, reduced by 30%
 *    when either side has no result in the 60 days before kick-off. It measures how strongly the recorded
 *    results point one way. It is not the chance of being right.
 */
export const MIN_RESULTS = 5;
export const MAX_RESULTS = 10;
const HOME_ADJUST = 1.1;
const AWAY_ADJUST = 0.9;
const EVEN_GAP = 0.12; // home adjustment alone never makes a reading
const FULL_GAP = 0.4;
const STALE_DAYS = 60;

export interface SideRecord {
  played: number;
  scored: number;
  conceded: number;
}

export type Read = "home" | "draw" | "away" | "even";

export interface MatchModel {
  read: Read;
  confidence: number;
  home: SideRecord;
  away: SideRecord;
  stale: boolean;
}

const norm = (s: string) => s.trim().toLowerCase();

function record(rows: FinishedRow[], team: string, kickoff: number) {
  const key = norm(team);
  const seen = new Set<string>();
  let played = 0;
  let scored = 0;
  let conceded = 0;
  let newest = 0;
  const sorted = [...rows].sort((a, b) => Date.parse(b.kickoff_at) - Date.parse(a.kickoff_at));
  for (const r of sorted) {
    if (played >= MAX_RESULTS) break;
    const home = norm(r.home) === key;
    if (!home && norm(r.away) !== key) continue;
    const at = Date.parse(r.kickoff_at);
    if (r.home_score === null || r.away_score === null || !(at < kickoff)) continue;
    // The same match can be stored twice (fixture feed and verified history).
    const day = `${norm(r.home)}|${norm(r.away)}|${r.kickoff_at.slice(0, 10)}`;
    if (seen.has(day)) continue;
    seen.add(day);
    played += 1;
    scored += home ? r.home_score : r.away_score;
    conceded += home ? r.away_score : r.home_score;
    newest = Math.max(newest, at);
  }
  return {
    played,
    scored: played ? scored / played : 0,
    conceded: played ? conceded / played : 0,
    newest,
  };
}

function poisson(mean: number): number[] {
  const out = [Math.exp(-mean)];
  for (let k = 1; k <= 10; k += 1) out.push(((out[k - 1] as number) * mean) / k);
  return out;
}

const clamp = (n: number) => Math.min(4, Math.max(0.2, n));

/** Null when either side has fewer than `MIN_RESULTS` recorded results before kick-off. */
export function matchModel(
  rows: FinishedRow[],
  homeTeam: string,
  awayTeam: string,
  kickoffAt: string,
): MatchModel | null {
  const kickoff = Date.parse(kickoffAt);
  const home = record(rows, homeTeam, kickoff);
  const away = record(rows, awayTeam, kickoff);
  if (home.played < MIN_RESULTS || away.played < MIN_RESULTS) return null;

  const hg = poisson(clamp(((home.scored + away.conceded) / 2) * HOME_ADJUST));
  const ag = poisson(clamp(((away.scored + home.conceded) / 2) * AWAY_ADJUST));
  const w = { home: 0, draw: 0, away: 0 };
  hg.forEach((p, i) =>
    ag.forEach((q, j) => {
      w[i > j ? "home" : i < j ? "away" : "draw"] += p * q;
    }),
  );
  const total = w.home + w.draw + w.away;
  const ranked = (["home", "draw", "away"] as const)
    .map((side) => ({ side, share: w[side] / total }))
    .sort((a, b) => b.share - a.share) as { side: "home" | "draw" | "away"; share: number }[];
  const [first, second] = ranked as [(typeof ranked)[number], (typeof ranked)[number]];
  const gap = first.share - second.share;
  const stale = Math.min(home.newest, away.newest) < kickoff - STALE_DAYS * 86_400_000;
  const depth = (home.played + away.played) / (MAX_RESULTS * 2);
  const confidence = Math.round(
    100 * (0.7 * Math.min(gap / FULL_GAP, 1) + 0.3 * depth) * (stale ? 0.7 : 1),
  );
  const side = (s: typeof home): SideRecord => ({
    played: s.played,
    scored: s.scored,
    conceded: s.conceded,
  });
  return {
    read: gap < EVEN_GAP ? "even" : first.side,
    confidence,
    home: side(home),
    away: side(away),
    stale,
  };
}
