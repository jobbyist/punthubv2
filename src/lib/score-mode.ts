import { supabase } from "@/integrations/supabase/client";

/**
 * Mini-Leagues "Simple score" mode (owner approved, 19 Dec 2026). Members guess the full-time score of each match in
 * the league's 1 to 3 competitions. Guesses stay inside the league: they never reach `predictions`, the hash chain,
 * units, ROI, public profiles or public leaderboards. Mirrors `public.score_pick_points` in the database.
 */
export type ScoringMode = "markets" | "score";
export const SCORING_MODES: readonly ScoringMode[] = ["markets", "score"];

export const SCORE_EXACT_POINTS = 3;
export const SCORE_GOAL_DIFF_POINTS = 2;
export const SCORE_RESULT_POINTS = 1;
export const SCORE_MAX_GOALS = 9;
export const SCORE_MIN_COMPETITIONS = 1;
export const SCORE_MAX_COMPETITIONS = 3;
export const SCORE_DEFAULT_COMPETITION = "Betway Premiership";

/** Members can choose Simple score from Fri 8 Jan 2027 07:00 SAST. Admins can test it before (the database checks too). */
export const SCORE_MODE_RELEASE_AT = "2027-01-08T05:00:00Z";

export function scoreModeOpen(isAdmin: boolean, now: Date = new Date()): boolean {
  return isAdmin || now.getTime() >= Date.parse(SCORE_MODE_RELEASE_AT);
}

export interface Score {
  home: number;
  away: number;
}

/** Points for one guess against a final score: 3 exact, 2 right result and goal difference, 1 right result, 0 wrong. */
export function scoreModePoints(pick: Score, final: Score): 0 | 1 | 2 | 3 {
  if (pick.home === final.home && pick.away === final.away) return 3;
  const pickDiff = pick.home - pick.away;
  const finalDiff = final.home - final.away;
  if (Math.sign(pickDiff) !== Math.sign(finalDiff)) return 0;
  return pickDiff === finalDiff ? 2 : 1;
}

export function clampGoals(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(SCORE_MAX_GOALS, Math.round(n)));
}

export interface ScoreFixture {
  fixture_id: string;
  competition: string;
  home: string;
  away: string;
  kickoff_at: string;
  status: string;
  home_score: number | null;
  away_score: number | null;
  my_home: number | null;
  my_away: number | null;
  my_points: number | null;
  counted: boolean;
}

export interface MemberScore {
  fixture_id: string;
  user_id: string;
  username: string;
  home_goals: number;
  away_goals: number;
  points: number | null;
}

export interface ScoreBreakdown {
  user_id: string;
  exact: number;
  goal_diff: number;
  result_only: number;
}

export interface ScoreContext {
  league_id: string;
  league_name: string;
  my_home: number | null;
  my_away: number | null;
}

export interface ScoreDue {
  league_id: string;
  league_name: string;
  missing: number;
}

/** A guess can be changed until kick-off; the server refuses after kick-off even if the page is stale. */
export function isLocked(
  f: Pick<ScoreFixture, "status" | "kickoff_at">,
  now: Date = new Date(),
): boolean {
  return f.status !== "scheduled" || Date.parse(f.kickoff_at) <= now.getTime();
}

export async function fetchScoreFixtures(
  leagueId: string,
  weekStart: string,
): Promise<ScoreFixture[]> {
  const { data, error } = await supabase.rpc("league_score_fixtures", {
    p_league: leagueId,
    p_week: weekStart,
  });
  if (error) throw error;
  return (data ?? []) as ScoreFixture[];
}

export async function fetchMemberScores(
  leagueId: string,
  weekStart: string,
): Promise<MemberScore[]> {
  const { data, error } = await supabase.rpc("league_fixture_scores", {
    p_league: leagueId,
    p_week: weekStart,
  });
  if (error) throw error;
  return (data ?? []) as MemberScore[];
}

export async function fetchScoreBreakdown(
  leagueId: string,
  weekStart?: string,
): Promise<ScoreBreakdown[]> {
  const { data, error } = await supabase.rpc("league_score_breakdown", {
    p_league: leagueId,
    ...(weekStart ? { p_week: weekStart } : {}),
  });
  if (error) throw error;
  return (data ?? []) as ScoreBreakdown[];
}

/** Saves (or changes) the caller's guess. Resolves true when an earlier guess was changed. */
export async function saveScorePick(fixtureId: string, score: Score): Promise<boolean> {
  const { data, error } = await supabase.rpc("save_score_pick", {
    p_fixture: fixtureId,
    p_home: clampGoals(score.home),
    p_away: clampGoals(score.away),
  });
  if (error) throw error;
  return Boolean(data);
}

export async function clearScorePick(fixtureId: string): Promise<void> {
  const { error } = await supabase.rpc("clear_score_pick", { p_fixture: fixtureId });
  if (error) throw error;
}

export async function fetchScoreContext(fixtureId: string): Promise<ScoreContext[]> {
  const { data, error } = await supabase.rpc("score_pick_context", { p_fixture: fixtureId });
  if (error) throw error;
  return (data ?? []) as ScoreContext[];
}

export async function fetchScoresDue(): Promise<ScoreDue[]> {
  const { data, error } = await supabase.rpc("score_picks_due");
  if (error) throw error;
  return (data ?? []) as ScoreDue[];
}

export async function setLeagueScoringMode(
  leagueId: string,
  mode: ScoringMode,
  competitions?: string[],
): Promise<void> {
  const { error } = await supabase.rpc("set_league_scoring_mode", {
    p_league: leagueId,
    p_mode: mode,
    ...(competitions ? { p_competitions: competitions } : {}),
  });
  if (error) throw error;
}

/** Football competitions with matches in the next three weeks, for the create form (names as stored on fixtures). */
export async function fetchUpcomingCompetitions(now: Date = new Date()): Promise<string[]> {
  const to = new Date(now.getTime() + 21 * 86_400_000);
  const { data, error } = await supabase
    .from("fixtures")
    .select("competition")
    .eq("sport", "soccer")
    .gte("kickoff_at", now.toISOString())
    .lte("kickoff_at", to.toISOString())
    .limit(1000);
  if (error) throw error;
  const counts = new Map<string, number>();
  for (const r of data ?? []) counts.set(r.competition, (counts.get(r.competition) ?? 0) + 1);
  return orderCompetitions([...counts.keys()]);
}

/** Betway Premiership first, then alphabetical. */
export function orderCompetitions(names: string[]): string[] {
  const unique = [...new Set(names.filter(Boolean))];
  return unique.sort((a, b) =>
    a === SCORE_DEFAULT_COMPETITION
      ? -1
      : b === SCORE_DEFAULT_COMPETITION
        ? 1
        : a.localeCompare(b, "en-ZA"),
  );
}

/** Groups a week's matches by SAST calendar day (YYYY-MM-DD), in kick-off order. */
export function groupByDay<T extends { kickoff_at: string }>(rows: T[]): [string, T[]][] {
  const out = new Map<string, T[]>();
  for (const r of [...rows].sort((a, b) => Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at))) {
    const day = new Date(Date.parse(r.kickoff_at) + 2 * 3_600_000).toISOString().slice(0, 10);
    const list = out.get(day) ?? [];
    list.push(r);
    out.set(day, list);
  }
  return [...out.entries()];
}

/** Monday `weeks` weeks before or after a Monday (YYYY-MM-DD). */
export function shiftWeek(weekStart: string, weeks: number): string {
  const d = new Date(`${weekStart}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
}

/** WhatsApp text for a Simple score league: the league name and the link only. */
export function scoreLeagueShareText(name: string, url: string): string {
  return `Guess the scores with me on Puntr in "${name}". 3 points for the exact score. Free, 18+. ${url}`;
}
