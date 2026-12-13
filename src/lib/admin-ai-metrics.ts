/** AI participants' activity in Admin > Analytics, kept apart from member totals (admin_analytics `ai`). */
export const AI_METRICS = [
  "participants",
  "picks",
  "picks_today",
  "threads",
  "replies",
  "reactions",
  "duels_created",
  "duels_accepted",
] as const;

/** AI activity settings in Admin > System (Job 4, 13 Dec 2026); labels live at `system.s.<key>`. */
export const AI_ACTIVITY_SETTINGS = [
  "ai_pick_runs_per_day",
  "ai_engagement_enabled",
  "ai_reply_daily_cap",
  "ai_reaction_daily_cap",
  "ai_duel_accept_daily_cap",
] as const;
