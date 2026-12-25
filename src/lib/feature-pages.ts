/**
 * Keys the redesigned feature pages read through templates (`t(`...${key}...`)`). One list per page, used by the
 * pages and checked by feature-pages.test.ts so a member never sees a raw translation key.
 */

/** PuntPoints earning rules shown on /puntpoints. Values mirror PuntPoints v2 (docs/puntpoints.md, 13 Dec 2026). */
export const PUNTPOINTS_EARN_KEYS = [
  "lock",
  "correct",
  "upset",
  "streak",
  "league",
  "duels",
] as const;
export const PUNTPOINTS_SPEND_KEYS = ["ott", "credits", "pro", "tickets", "tipster"] as const;
export const PUNTPOINTS_RULE_KEYS = ["cash", "sale", "rank", "duels"] as const;
export const PUNTPOINTS_FACT_KEYS = ["lock", "correct", "streak"] as const;
/** This-week panel on /puntpoints: static keys, plus next{3,5,10} from STREAK_TARGETS in puntpoints-week.ts. */
export const PUNTPOINTS_WEEK_KEYS = [
  "title",
  "locks",
  "scoring",
  "of",
  "streak",
  "streakValue",
  "top",
  "reset",
] as const;

/** PuntPicks hero facts and how-it-works cards on /puntpicks. */
export const PUNTPICKS_FACT_KEYS = ["quick", "deep", "pro"] as const;
export const PUNTPICKS_HOW_KEYS = ["lock", "data", "cost"] as const;

/** `slips:builderPage` and `slips:converterPage`: numbered steps and questions. */
export const SLIP_STEP_KEYS = ["1", "2", "3"] as const;
export const SLIP_FAQ_KEYS = ["1", "2", "3", "4"] as const;
