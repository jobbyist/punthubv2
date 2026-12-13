/**
 * The engagement moments Puntr supports with data it already has, and which channel carries each. High-frequency
 * nudges prefer in-app and push; email is kept for weekly or milestone moments. Nothing here is a promise of
 * profit, and no moment mentions a bookmaker partner.
 */
export type Channel = "in_app" | "push" | "email";

export interface Moment {
  key: string;
  /** What triggers it, in data Puntr already holds. */
  trigger: string;
  channels: readonly Channel[];
  category: "account" | "service" | "matchday" | "product" | "marketing";
  /** Built in this release, or already live. */
  status: "live" | "built" | "later";
}

export const MOMENTS: readonly Moment[] = [
  {
    key: "first_pick",
    trigger: "Signed up, profile done, no pick yet (day 2)",
    channels: ["email", "in_app"],
    category: "marketing",
    status: "live",
  },
  {
    key: "pick_lock_reminder",
    trigger: "Open pick or followed team kicks off in about 60 minutes",
    channels: ["push", "in_app"],
    category: "matchday",
    status: "later",
  },
  {
    key: "graded",
    trigger: "A pick is graded from the verified result",
    channels: ["in_app", "push"],
    category: "service",
    status: "live",
  },
  {
    key: "live_goal",
    trigger: "Goal in a match the member has an ungraded pick on or follows (opt-in)",
    channels: ["push", "in_app"],
    category: "matchday",
    status: "built",
  },
  {
    key: "live_full_time",
    trigger: "Full time in the same matches (opt-in)",
    channels: ["push", "in_app"],
    category: "matchday",
    status: "built",
  },
  {
    key: "puntpicks_ready",
    trigger: "PuntPicks drafts delivered and waiting for review",
    channels: ["in_app", "push"],
    category: "service",
    status: "later",
  },
  {
    key: "streak_at_risk",
    trigger: "Active streak and no pick today",
    channels: ["push", "in_app"],
    category: "matchday",
    status: "later",
  },
  {
    key: "weekly_digest",
    trigger: "Weekly, Mondays: the member's verified record and the week's fixtures",
    channels: ["email"],
    category: "service",
    status: "built",
  },
  {
    key: "lapsed",
    trigger: "No pick for 21 days (once, marketing opt-in only)",
    channels: ["email"],
    category: "marketing",
    status: "built",
  },
];

export const MOMENT_KEYS = MOMENTS.map((m) => m.key);
