/** Admin > Mini-Leagues & Growth: shared constants (keys are built from these, so a test checks the copy). */
export const MILESTONE_STATUSES = ["planned", "on_track", "at_risk", "done", "missed"] as const;
export const LEGAL_STATUSES = [
  "open",
  "sent_to_counsel",
  "in_review",
  "approved",
  "changes_required",
  "not_needed",
] as const;
export const GIVEAWAY_STATUSES = [
  "draft",
  "awaiting_legal",
  "approved",
  "open",
  "closed",
  "drawn",
] as const;
export const GROWTH_PRIORITIES = ["low", "medium", "high"] as const;

/** Live numbers behind a milestone's `metric` key. */
export const METRIC_SOURCES: Record<string, string> = {
  leagues_created: "leagues_created",
  qualified_leagues: "qualified_leagues",
  members: "members",
  wap: "wap_last_week",
};

/** Entry tiers for the monthly draw, mirrored from the database (giveaways.tier2_members / tier3_members). */
export function entriesForLeagueSize(size: number, tier2 = 8, tier3 = 15): number {
  if (size < 4) return 0;
  if (size >= tier3) return 3;
  if (size >= tier2) return 2;
  return 1;
}

export type GrowthMetrics = {
  members: number;
  wap_last_week: number;
  wap_this_week: number;
  /** Same as wap_*_week, counting Simple score league guesses as picks (owner decision 4, 19 Dec 2026). */
  wap_last_week_incl_scores?: number;
  wap_this_week_incl_scores?: number;
  leagues_score_mode?: number;
  score_picks_7d?: number;
  score_pickers_7d?: number;
  leagues_created: number;
  leagues_active: number;
  league_members: number;
  qualified_leagues: number;
  size_1_3: number;
  size_4_7: number;
  size_8_14: number;
  size_15_plus: number;
  joins_7d: number;
  joins_30d: number;
  invite_joins_30d: number;
  bonus_awards_last_run: number;
};

export function metricValue(metrics: GrowthMetrics | undefined, metric: string | null) {
  if (!metrics || !metric) return null;
  const key = METRIC_SOURCES[metric];
  const value = key ? (metrics as unknown as Record<string, number | undefined>)[key] : undefined;
  return value == null ? null : Number(value);
}

/** Day number since launch of the 180-day plan (day 0 = 14 Dec 2026), clamped to 0..180. */
export function planDay(now: Date = new Date()): number {
  const start = Date.UTC(2026, 11, 14);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.min(180, Math.max(0, Math.round((today - start) / 86_400_000)));
}
