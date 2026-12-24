import { supabase } from "@/integrations/supabase/client";

/** Every feature that can take credits, in the order plan pages list them. Copy: plans.use.<key> (tested). */
export const ALLOWANCE_FEATURES = [
  "punt_ai_live",
  "punt_ai_writeup",
  "past_meetings",
  "puntpicks_quick",
  "puntpicks_deep",
  "betslip_analysis",
  "slip_analysis",
] as const;
export type AllowanceFeature = (typeof ALLOWANCE_FEATURES)[number];

export type Allowance = {
  plan: "pro" | "annual_pass" | null;
  allowance: number;
  left: number;
  resetsAt: string | null;
  /** The member's own credits, used only after the allowance. */
  balance: number;
  used: { feature: AllowanceFeature; uses: number; credits: number }[];
};

export function toAllowance(raw: unknown): Allowance {
  const r = (raw ?? {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" ? v : 0);
  const plan = r["plan"] === "pro" || r["plan"] === "annual_pass" ? r["plan"] : null;
  const used = Array.isArray(r["used"]) ? (r["used"] as Record<string, unknown>[]) : [];
  return {
    plan,
    allowance: n(r["allowance"]),
    left: n(r["left"]),
    resetsAt: typeof r["resets_at"] === "string" ? r["resets_at"] : null,
    balance: n(r["balance"]),
    used: used.flatMap((u) =>
      (ALLOWANCE_FEATURES as readonly unknown[]).includes(u["feature"])
        ? [
            {
              feature: u["feature"] as AllowanceFeature,
              uses: n(u["uses"]),
              credits: n(u["credits"]),
            },
          ]
        : [],
    ),
  };
}

export async function fetchAllowance(): Promise<Allowance> {
  const { data, error } = await supabase.rpc("my_pro_allowance" as never);
  if (error) throw error;
  return toAllowance(data);
}
