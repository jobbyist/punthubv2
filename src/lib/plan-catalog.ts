/**
 * The one list of what Pay-As-You-Go credits buy and what Puntr Pro includes. Every plan screen renders from
 * here, and plan-catalog.test.ts fails if any entry lacks English or Afrikaans copy, so a raw key such as
 * "pro.f3" can never reach a member again. Copy lives in plans.catalog.
 */
import { PUNTPICKS_DEFAULTS } from "@/lib/puntpicks";
import { PUNT_AI_FOUNDING_CREDIT_COST, PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";
import { BUILDER, builderReleased } from "@/lib/slips/builder";
import { DEEP_STATS_CREDITS, SLIP_AI_CREDITS, SLIP_LIMITS } from "@/lib/slips/limits";

/** Defaults of the punt_ai_*_cap rows in app_settings, which the database enforces. */
export const PUNT_AI_CAPS = {
  pro: { day: 40, month: 600 },
  other: { day: 20, month: 300 },
} as const;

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
  paygDay: PUNT_AI_CAPS.other.day,
  paygMonth: PUNT_AI_CAPS.other.month,
  proDay: PUNT_AI_CAPS.pro.day,
  proMonth: PUNT_AI_CAPS.pro.month,
};

const ENTRIES: Record<PlanFeature, Omit<PlanEntry, "key">> = {
  puntAi: { credits: ai.cost, values: ai },
  writeup: { credits: ai.cost, values: ai },
  puntPicks: {
    credits: PUNTPICKS_CREDITS.quick,
    values: {
      quick: PUNTPICKS_CREDITS.quick,
      deep: PUNTPICKS_CREDITS.deep,
      day: PUNTPICKS_DEFAULTS.dailyFixturesPerMember,
    },
  },
  slipRead: {
    credits: SLIP_AI_CREDITS,
    values: { cost: SLIP_AI_CREDITS, paygDay: SLIP_LIMITS.perDay, proDay: SLIP_LIMITS.proAiPerDay },
  },
  builder: {
    credits: BUILDER.credits,
    values: {
      cost: BUILDER.credits,
      paygDay: BUILDER.paygPerDay,
      proDay: BUILDER.proPerDay,
      proMonth: BUILDER.proPerMonth,
    },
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
