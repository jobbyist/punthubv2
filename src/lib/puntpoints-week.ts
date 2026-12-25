/**
 * This week's PuntPoints progress, worked out the same way the database awards points (PuntPoints v2, 13 Dec 2026,
 * supabase/migrations/20261213220100_puntpoints_v2_accuracy_not_volume.sql): weeks start on Monday 00:00 South African
 * time, lock points stop at 10 a week, scoring picks stop at 15 a week, and a streak counts correct picks in a row with
 * voids skipped and a loss resetting it.
 */

export const LOCK_WEEK_CAP = 10;
export const SCORING_WEEK_CAP = 15;
/** Streak lengths that pay a bonus. Their copy lives in pages.json under puntpoints.week.next{n}. */
export const STREAK_TARGETS = [3, 5, 10] as const;
export type StreakTarget = (typeof STREAK_TARGETS)[number];

const SAST_OFFSET_MS = 2 * 60 * 60 * 1000; // Africa/Johannesburg is UTC+2 all year.

/** Monday 00:00 South African time for the week holding `now`, as an instant. */
export function weekStartSast(now: Date): Date {
  const local = new Date(now.getTime() + SAST_OFFSET_MS);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  const midnight = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() - daysSinceMonday,
  );
  return new Date(midnight - SAST_OFFSET_MS);
}

export interface SettledResult {
  prediction_id: string | null;
  result: string | null;
  settled_at: string | null;
}

/** Correct picks in a row, newest first, ignoring voids. Mirrors the ordering in settlement_award_points(). */
export function currentStreak(results: SettledResult[]): number {
  const settled = results
    .filter((r) => r.result === "won" || r.result === "lost")
    .sort((a, b) => {
      const byTime = (b.settled_at ?? "").localeCompare(a.settled_at ?? "");
      return byTime !== 0 ? byTime : (a.prediction_id ?? "").localeCompare(b.prediction_id ?? "");
    });
  let streak = 0;
  for (const r of settled) {
    if (r.result === "lost") break;
    streak += 1;
  }
  return streak;
}

/** The next streak length that pays a bonus, or null once the top one is passed. */
export function nextStreakTarget(streak: number): StreakTarget | null {
  return STREAK_TARGETS.find((t) => t > streak) ?? null;
}

export interface WeekProgress {
  locks: number;
  scoring: number;
  streak: number;
}

/** Counts this week's award rows, capped at the weekly limits in case of manual adjustments. */
export function countWeekAwards(
  rows: { rule_code: string | null }[],
): Pick<WeekProgress, "locks" | "scoring"> {
  const locks = rows.filter((r) => r.rule_code === "pick_locked").length;
  const scoring = rows.filter((r) => r.rule_code === "pick_settled").length;
  return { locks: Math.min(locks, LOCK_WEEK_CAP), scoring: Math.min(scoring, SCORING_WEEK_CAP) };
}
