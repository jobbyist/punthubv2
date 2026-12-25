/**
 * Parallel budget visibility (owner, 12 Dec 2026). Pure helpers: which admin alerts the current family spend and
 * guard backoffs call for. The server side (budget-alerts.server.ts) reads the rows and raises or clears them.
 * Operational facts only: family names, amounts, reasons and end times. Never member data.
 */

export const BUDGET_ALERT_KIND = "pfie_budget_backoff";
/** Alert when a family reaches this share of its monthly ceiling. */
export const BUDGET_ALERT_SHARE = 0.8;

export interface FamilyBudget {
  family: string;
  monthlyUsd: number;
  spentUsd: number;
}

export interface GuardBackoff {
  scope: string;
  scopeKey: string;
  blockedUntil: string;
  reasonCode: string;
  feature: string | null;
  competition: string | null;
}

export interface BudgetAlert {
  key: string;
  title: string;
  body: string;
  severity: "warning" | "critical";
}

const usd = (n: number) => `US$${n.toFixed(2)}`;

/** Plain-English reason for a guard backoff code. Unknown codes are shown as they are. */
export function backoffReason(code: string): string {
  const reasons: Record<string, string> = {
    family_monthly_usd_budget_exhausted: "monthly ceiling reached",
    global_parallel_period_budget_exhausted: "US$200 hard stop reached",
    provider_daily_call_cap_exhausted: "daily call cap reached",
    provider_monthly_call_cap_exhausted: "monthly call cap reached",
    provider_price_missing: "price missing for this provider",
    provider_quota_not_configured: "call cap not configured",
    settlement_reserve_not_configured: "settlement reserve not configured",
  };
  return reasons[code] ?? code.replace(/_/g, " ");
}

/** "parallel:general" -> lane "general" of family "parallel". */
export function backoffLane(scopeKey: string): { target: string; lane: string | null } {
  const lane = /:(general|settlement)$/.exec(scopeKey)?.[1] ?? null;
  return { target: lane ? scopeKey.slice(0, -(lane.length + 1)) : scopeKey, lane };
}

export function activeBackoffs(rows: GuardBackoff[], now: Date): GuardBackoff[] {
  return rows
    .filter((r) => Date.parse(r.blockedUntil) > now.getTime())
    .sort((a, b) => a.blockedUntil.localeCompare(b.blockedUntil));
}

/** Parallel backoffs only: other providers (Resend, Gemini) have their own handling. */
export function isParallelBackoff(r: GuardBackoff): boolean {
  return r.scopeKey.startsWith("parallel");
}

export function budgetAlerts(
  budgets: FamilyBudget[],
  backoffs: GuardBackoff[],
  now: Date,
): BudgetAlert[] {
  const month = now.toISOString().slice(0, 7);
  const alerts: BudgetAlert[] = [];
  for (const b of budgets) {
    if (!(b.monthlyUsd > 0)) continue;
    const share = b.spentUsd / b.monthlyUsd;
    if (share < BUDGET_ALERT_SHARE) continue;
    const pct = Math.floor(share * 100);
    alerts.push({
      key: `budget-80:${b.family}:${month}`,
      title: `Parallel ${b.family}: ${pct}% of the monthly ceiling used`,
      body: `${usd(b.spentUsd)} of ${usd(b.monthlyUsd)} this month. Calls stop at the ceiling (core general traffic stops US$10 earlier). Check Admin > PFIE before raising anything.`,
      severity: share >= 1 ? "critical" : "warning",
    });
  }
  for (const r of activeBackoffs(backoffs, now).filter(isParallelBackoff)) {
    const { target, lane } = backoffLane(r.scopeKey);
    const where = [r.feature, r.competition].filter(Boolean).join(", ");
    alerts.push({
      key: `backoff:${r.scope}:${r.scopeKey}`,
      title: `Parallel calls paused: ${target}${lane ? ` (${lane})` : ""}, ${backoffReason(r.reasonCode)}`,
      body:
        `The spend guard paused ${r.scope} ${target}${lane ? `, ${lane} lane` : ""} until ` +
        `${r.blockedUntil.replace("T", " ").slice(0, 16)} UTC. Reason: ${backoffReason(r.reasonCode)}.` +
        (where ? ` First blocked call: ${where}.` : ""),
      severity: lane === "settlement" || r.scope === "global" ? "critical" : "warning",
    });
  }
  return alerts;
}
