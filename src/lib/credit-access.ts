/** What one paid PUNT AI use would come out of. The database decides (`credit_access`); this only reads its answer. */
import type { SupabaseClient } from "@supabase/supabase-js";

export type CreditPlan = "admin" | "pro" | "credits" | "none";
export type CreditFeature =
  | "punt_ai_live"
  | "punt_ai_writeup"
  | "past_meetings"
  | "puntpicks_quick"
  | "puntpicks_deep"
  | "betslip_analysis"
  | "slip_analysis";

export type CreditAccess = {
  /** `pro` = the monthly allowance covers it, `credits` = the member's own credits do, `none` = neither does. */
  plan: CreditPlan;
  cost: number;
  balance: number;
  /** On Puntr Pro or a pass, whether or not anything is left of the allowance. */
  pro: boolean;
  left: number;
  allowance: number;
  resetsAt: string | null;
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function toCreditAccess(raw: unknown): CreditAccess {
  const r = (raw ?? {}) as Record<string, unknown>;
  const plan = ["admin", "pro", "credits"].includes(String(r["plan"]))
    ? (r["plan"] as CreditPlan)
    : "none";
  return {
    plan,
    cost: num(r["cost"]),
    balance: num(r["balance"]),
    pro: r["pro"] === true,
    left: num(r["left"]),
    allowance: num(r["allowance"]),
    resetsAt: typeof r["resets_at"] === "string" ? r["resets_at"] : null,
  };
}

/** Throws when it cannot be read: an unreadable wallet is an error, never an empty one. */
export async function readCreditAccess(
  db: SupabaseClient,
  userId: string,
  feature: CreditFeature,
): Promise<CreditAccess> {
  const { data, error } = await db.rpc("credit_access", { p_user: userId, p_feature: feature });
  if (error) throw error;
  return toCreditAccess(data);
}
