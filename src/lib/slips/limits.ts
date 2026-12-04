/** Betslip converter limits and prices: the single source for the server and for every price table. */
export const SLIP_LIMITS = {
  perMinute: 3,
  perDay: 20,
  /** AI reads per 24 h before paid features open. */
  aiPerDay: 5,
  /** AI reads per 24 h included in Puntr Pro. */
  proAiPerDay: 10,
  /** Owner admin accounts with the unlimited_ai entitlement. */
  unlimitedAiPerDay: 1000,
} as const;

/** Credits for one successful AI read on Pay-As-You-Go. Mirrors credit_prices.slip_analysis. */
export const SLIP_AI_CREDITS = 3;
/** Credits for one PUNT AI live-web answer. Mirrors credit_prices.punt_ai_live. */
export const PUNT_AI_CREDITS = 2;

/** Credits to open one tipster's advanced analytics for a day. Mirrors credit_prices.tipster_deep_stats. */
export const DEEP_STATS_CREDITS = 2;

export type SlipPlan = "open" | "pro" | "payg" | "free";

/** Which converter plan applies. Pro members get their allowance at once; others are open until paid features start. */
export function slipPlan(input: { paidLive: boolean; pro: boolean; balance: number }): SlipPlan {
  if (input.pro) return "pro";
  if (!input.paidLive) return "open";
  return input.balance >= SLIP_AI_CREDITS ? "payg" : "free";
}

export function aiCapFor(plan: SlipPlan): number {
  if (plan === "pro") return SLIP_LIMITS.proAiPerDay;
  if (plan === "payg") return SLIP_LIMITS.perDay;
  return plan === "open" ? SLIP_LIMITS.aiPerDay : 0;
}
