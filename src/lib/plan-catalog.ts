/**
 * The one list of what Pay-As-You-Go credits buy and what Puntr Pro includes. Every plan screen renders from
 * here, and plan-catalog.test.ts fails if any entry lacks English or Afrikaans copy, so a raw key such as
 * "pro.f3" can never reach a member again. Copy lives in plans.catalog.
 */
import { PUNTPICKS_DEFAULTS } from "@/lib/puntpicks";
import { PUNT_AI_FOUNDING_CREDIT_COST, PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";
import { BUILDER, builderReleased } from "@/lib/slips/builder";
import { DEEP_STATS_CREDITS, SLIP_AI_CREDITS } from "@/lib/slips/limits";

/**
 * Credits Puntr Pro includes each month for everything PUNT AI does, and what an Annual Pass bought from
 * 25 December 2026 includes. The database enforces both (app_settings pro_credits_*); passes bought before then keep
 * their earlier terms.
 */
export const PRO_CREDITS = 150;
export const ANNUAL_PASS_CREDITS = 50;
/** From here down, PUNT AI and the plan page say that the month's credits are running low. */
export const LOW_CREDITS = 20;
/** What finding a match's earlier meetings costs. Mirrors the `past_meetings` row of credit_prices. */
export const PAST_MEETINGS_CREDITS = 2;

/**
 * What a PuntPicks draft costs per fixture. These mirror the `puntpicks_quick` and `puntpicks_deep` rows of
 * credit_prices, which the database charges from. The PuntPicks screen itself shows the live rows before a run;
 * if Admin changes a price, change it here in the same release so the Pricing page stays true.
 */
export const PUNTPICKS_CREDITS = { quick: 1, deep: 3 } as const;

export const PLAN_FEATURES = [
  "puntAi",
  "puntPicks",
  "writeup",
  "pastMeetings",
  "slipRead",
  "builder",
  "analytics",
  "adFree",
  "badge",
  "support",
  "whatsapp",
] as const;
export type PlanFeature = (typeof PLAN_FEATURES)[number];

export interface PlanEntry {
  key: PlanFeature;
  /** Pay-As-You-Go credits per use; null when credits cannot buy it. */
  credits: number | null;
  /** Interpolation values for plans.catalog.<key>.payg and .pro. */
  values: Record<string, number>;
}

const ai = {
  cost: PUNT_AI_LIVE_CREDIT_COST,
  founding: PUNT_AI_FOUNDING_CREDIT_COST,
  allowance: PRO_CREDITS,
};

const ENTRIES: Record<PlanFeature, Omit<PlanEntry, "key">> = {
  puntAi: { credits: ai.cost, values: ai },
  writeup: { credits: ai.cost, values: ai },
  pastMeetings: {
    credits: PAST_MEETINGS_CREDITS,
    values: { cost: PAST_MEETINGS_CREDITS, allowance: PRO_CREDITS },
  },
  puntPicks: {
    credits: PUNTPICKS_CREDITS.quick,
    values: {
      quick: PUNTPICKS_CREDITS.quick,
      deep: PUNTPICKS_CREDITS.deep,
      day: PUNTPICKS_DEFAULTS.dailyFixturesPerMember,
      allowance: PRO_CREDITS,
    },
  },
  slipRead: {
    credits: SLIP_AI_CREDITS,
    values: { cost: SLIP_AI_CREDITS, allowance: PRO_CREDITS },
  },
  builder: {
    credits: BUILDER.credits,
    values: { cost: BUILDER.credits, allowance: PRO_CREDITS },
  },
  analytics: { credits: DEEP_STATS_CREDITS, values: { cost: DEEP_STATS_CREDITS } },
  adFree: { credits: null, values: {} },
  badge: { credits: null, values: {} },
  support: { credits: null, values: {} },
  whatsapp: { credits: null, values: {} },
};

/** What may be shown now: the Betslip Builder is left out until its release. */
export function planEntries(now = Date.now()): PlanEntry[] {
  return PLAN_FEATURES.filter((key) => key !== "builder" || builderReleased(now)).map((key) => ({
    key,
    ...ENTRIES[key],
  }));
}

export function paygEntries(now?: number): PlanEntry[] {
  return planEntries(now).filter((e) => e.credits !== null);
}
