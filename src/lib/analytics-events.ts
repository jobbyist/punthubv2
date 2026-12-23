/**
 * The first-party events added for features shipped 12 and 13 Dec 2026 (Job 8), declared once.
 * `src/lib/analytics-events.test.ts` checks every name here is fired somewhere in `src`, matches the database name
 * pattern, uses only keys on the `log_application_event` allowlist, and falls in the category the migration assigns.
 * All of them go through `trackEvent`, so nothing is sent before the visitor accepts the Analytics purpose.
 * None carries personal data, pick selections, odds, amounts or free text, and none sends `fixture_id`.
 */

/** Property keys `log_application_event` keeps. Anything else is dropped by the database. */
export const ALLOWED_PROPERTY_KEYS = [
  "source",
  "category",
  "feature",
  "placement",
  "plan",
  "status",
  "sport",
  "competition",
  "channel",
  "provider",
  "result",
  "duration_ms",
  "count",
  "item_type",
  "surface",
  "cta",
  "variant",
  "error_code",
  "screen",
  "flow",
  "action",
  "method",
  "step",
  "device_type",
  "partner_id",
  "authenticated",
  "destination",
  "segment",
  "trigger",
  "trigger_reason",
  "outcome",
  "kind",
  "reason",
  "what",
  "slug",
  "position",
  "pack",
  "bookmaker",
  "quest_code",
  "market",
  "fixture_id",
] as const;

/** Event names the database accepts. */
export const EVENT_NAME_PATTERN = /^[a-z][a-z0-9_]{1,47}$/;

/** Mirrors the category CASE in `private.log_application_event`; the test checks the migration holds each pattern. */
export const NEW_CATEGORY_RULES = [
  { pattern: "^live_", category: "live_scores" },
  { pattern: "^puntpicks_", category: "puntpicks" },
  { pattern: "^punt_ai_", category: "punt_ai" },
  { pattern: "^(annual_pass_|referrals_)", category: "acquisition_and_revenue" },
  { pattern: "^(release_popup_|roadmap_|good_sport_)", category: "content_and_discovery" },
] as const;

export type TrackedEvent = {
  name: string;
  category: (typeof NEW_CATEGORY_RULES)[number]["category"];
  /** Property keys the event sends (a subset of ALLOWED_PROPERTY_KEYS; `fixture_id` is excluded by type). */
  props: readonly Exclude<(typeof ALLOWED_PROPERTY_KEYS)[number], "fixture_id">[];
  /** Where it fires, in plain words. */
  where: string;
  /** The question it answers. */
  question: string;
  /** True for the live-score events that shipped before Job 8. They are listed so the category is checked too. */
  shippedEarlier?: boolean;
};

export const TRACKED_EVENTS: readonly TrackedEvent[] = [
  // Live scores (already shipped; listed for the category rule only)
  {
    name: "live_score_page_viewed",
    category: "live_scores",
    props: ["count", "authenticated", "status"],
    where: "/live-scores",
    question: "How many members open the live scores page?",
    shippedEarlier: true,
  },
  {
    name: "live_score_my_picks_viewed",
    category: "live_scores",
    props: ["count"],
    where: "/live-scores, My live picks group",
    question: "Do members with open picks watch them live?",
    shippedEarlier: true,
  },
  {
    name: "live_score_card_clicked",
    category: "live_scores",
    props: ["surface", "kind"],
    where: "/live-scores cards",
    question: "Which live cards get opened?",
    shippedEarlier: true,
  },
  {
    name: "live_score_strip_viewed",
    category: "live_scores",
    props: ["surface", "count"],
    where: "Home live strip",
    question: "How often is the home strip seen with live matches?",
    shippedEarlier: true,
  },
  {
    name: "live_score_strip_clicked",
    category: "live_scores",
    props: ["surface", "cta"],
    where: "Home live strip",
    question: "Does the strip send members to a match or to all live scores?",
    shippedEarlier: true,
  },
  {
    name: "live_score_info_opened",
    category: "live_scores",
    props: ["screen"],
    where: "Live, unofficial info popover",
    question: "Do members read the unofficial-data note?",
    shippedEarlier: true,
  },

  // PuntPicks
  {
    name: "puntpicks_viewed",
    category: "puntpicks",
    props: ["status"],
    where: "/puntpicks once access is known (signed_out, off, blocked, ready)",
    question: "How many visitors reach PuntPicks and how many can use it?",
  },
  {
    name: "puntpicks_promo_viewed",
    category: "puntpicks",
    props: ["surface"],
    where: "PuntPicks banner on Home, Pricing, Tools and PUNT AI",
    question: "Where is the banner seen?",
  },
  {
    name: "puntpicks_promo_clicked",
    category: "puntpicks",
    props: ["surface"],
    where: "PuntPicks banner button",
    question: "Which placement sends members into PuntPicks?",
  },
  {
    name: "puntpicks_run_started",
    category: "puntpicks",
    props: ["kind", "variant", "count"],
    where: "Start button on /puntpicks (kind = mode, variant = depth)",
    question: "Which mode and depth do members choose, and for how many fixtures?",
  },
  {
    name: "puntpicks_run_created",
    category: "puntpicks",
    props: ["kind", "variant", "count"],
    where: "Run accepted by the server",
    question: "How many started runs are accepted?",
  },
  {
    name: "puntpicks_run_failed",
    category: "puntpicks",
    props: ["error_code"],
    where: "Run refused (credits, daily limit, unavailable)",
    question: "What blocks members from running PuntPicks?",
  },
  {
    name: "puntpicks_draft_locked",
    category: "puntpicks",
    props: ["method"],
    where: "Lock one or Lock all on the review screen",
    question: "How many drafts become locked picks, one at a time or all together?",
  },
  {
    name: "puntpicks_draft_skipped",
    category: "puntpicks",
    props: [],
    where: "Skip on a draft",
    question: "How often are drafts rejected?",
  },
  {
    name: "puntpicks_lock_failed",
    category: "puntpicks",
    props: ["error_code"],
    where: "Lock refused (odds, kick-off passed)",
    question: "What stops a lock?",
  },

  // PUNT AI
  {
    name: "punt_ai_opened",
    category: "punt_ai",
    props: ["kind"],
    where: "PUNT AI sheet opens (kind = match or general)",
    question: "How many members open PUNT AI and from a match page or not?",
  },
  {
    name: "punt_ai_question_sent",
    category: "punt_ai",
    props: ["kind"],
    where: "A question is sent (the text is never stored here)",
    question: "How many questions do members ask?",
  },
  {
    name: "punt_ai_answer_received",
    category: "punt_ai",
    props: ["result", "kind", "duration_ms"],
    where: "Reply finished (result = ok or the error code)",
    question: "How fast and how reliable are answers?",
  },
  {
    name: "punt_ai_answer_rated",
    category: "punt_ai",
    props: ["result"],
    where: "Thumbs up or down on a reply",
    question: "Are members happy with answers?",
  },

  // Annual Pass
  {
    name: "annual_pass_viewed",
    category: "acquisition_and_revenue",
    props: ["surface", "status"],
    where: "Annual Pass block on Pricing, Account and onboarding",
    question: "How many members see the offer and in what state (open, full, closed, paid)?",
  },
  {
    name: "annual_pass_cta_clicked",
    category: "acquisition_and_revenue",
    props: ["surface"],
    where: "Pricing page banner button to the claim block",
    question: "Does the Pricing banner lead to the claim?",
  },
  {
    name: "annual_pass_reserve_clicked",
    category: "acquisition_and_revenue",
    props: ["surface"],
    where: "Reserve or resend button",
    question: "How many members try to reserve?",
  },
  {
    name: "annual_pass_reserve_result",
    category: "acquisition_and_revenue",
    props: ["surface", "result"],
    where: "Server answer to a reservation",
    question: "How many reservations succeed and why do others fail?",
  },

  // Release pop-ups
  {
    name: "release_popup_shown",
    category: "content_and_discovery",
    props: ["slug"],
    where: "What's new pop-up on screen (slug from its Newsroom link)",
    question: "How many members see each release?",
  },
  {
    name: "release_popup_opened",
    category: "content_and_discovery",
    props: ["slug"],
    where: "Take a look button",
    question: "Which releases get read?",
  },
  {
    name: "release_popup_dismissed",
    category: "content_and_discovery",
    props: ["slug", "reason"],
    where: "Close button or timeout (reason = close or timeout)",
    question: "Are release pop-ups ignored?",
  },

  // Roadmap, Good Sport, Referrals
  {
    name: "roadmap_viewed",
    category: "content_and_discovery",
    props: ["count"],
    where: "/roadmap (count = sports live)",
    question: "Do visitors check what is coming?",
  },
  {
    name: "roadmap_link_clicked",
    category: "content_and_discovery",
    props: ["destination"],
    where: "Also-coming cards on /roadmap",
    question: "Which upcoming feature draws interest?",
  },
  {
    name: "good_sport_notify_opened",
    category: "content_and_discovery",
    props: ["surface"],
    where: "Premiere alert button (home card or podcast page)",
    question: "How many want a premiere alert?",
  },
  {
    name: "good_sport_notify_submitted",
    category: "content_and_discovery",
    props: ["result"],
    where: "Premiere alert form submitted (no email is sent to analytics)",
    question: "How many sign up for the alert?",
  },
  {
    name: "referrals_page_viewed",
    category: "acquisition_and_revenue",
    props: ["authenticated"],
    where: "/referrals",
    question: "How many members and visitors read the referral programme?",
  },
  {
    name: "referrals_programme_link_clicked",
    category: "acquisition_and_revenue",
    props: ["destination"],
    where: "Brand Ambassador link on /referrals",
    question: "Do members look for a wider partnership?",
  },
];

export const NEW_EVENT_NAMES = TRACKED_EVENTS.filter((e) => !e.shippedEarlier).map((e) => e.name);

/** Where a component sits, for the `surface` property: "home", "pricing", "tools"... Never includes ids or queries. */
export function routeSurface(pathname: string | undefined): string {
  const first = (pathname ?? "").split("?")[0]?.split("/").filter(Boolean)[0] ?? "";
  return first === "" ? "home" : first.slice(0, 32);
}

/** The Newsroom slug a release pop-up links to, or "none". Used for `slug`; never a title or message. */
export function releaseSlug(targetUrl: string | null | undefined): string {
  const match = /^\/newsroom\/([a-z0-9-]{1,80})/.exec(targetUrl ?? "");
  return match?.[1] ?? "none";
}
