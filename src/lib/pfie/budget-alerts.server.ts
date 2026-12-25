/**
 * Raises the `pfie_budget_backoff` admin alert when a Parallel family reaches 80% of its monthly ceiling or the
 * spend guard starts a backoff, and clears it when that is no longer true. Database reads only, no provider call.
 * Runs inside the five-minute settlement watchdog; a failure here never affects result syncing.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { clearResolvedAlerts, raiseAdminAlert } from "@/lib/admin-alerts.server";

import {
  BUDGET_ALERT_KIND,
  budgetAlerts,
  type FamilyBudget,
  type GuardBackoff,
} from "./budget-alerts";

export async function readBudgetState(
  db: SupabaseClient,
): Promise<{ budgets: FamilyBudget[]; backoffs: GuardBackoff[] }> {
  const [{ data: budgetRows, error: budgetError }, { data: backoffRows, error: backoffError }] =
    await Promise.all([
      db.from("api_budgets").select("family, monthly_usd").like("family", "parallel%"),
      db
        .from("api_provider_backoff")
        .select("scope, scope_key, blocked_until, reason_code, feature, competition")
        .gt("blocked_until", new Date(Date.now() - 7 * 86_400_000).toISOString()),
    ]);
  if (budgetError) throw budgetError;
  if (backoffError) throw backoffError;
  const budgets: FamilyBudget[] = await Promise.all(
    ((budgetRows ?? []) as { family: string; monthly_usd: number | string }[]).map(async (row) => {
      const { data: spent, error } = await db.rpc("api_family_spend_usd", { p_family: row.family });
      if (error) throw error;
      return {
        family: row.family,
        monthlyUsd: Number(row.monthly_usd),
        spentUsd: Number(spent ?? 0),
      };
    }),
  );
  const backoffs = (
    (backoffRows ?? []) as {
      scope: string;
      scope_key: string;
      blocked_until: string;
      reason_code: string;
      feature: string | null;
      competition: string | null;
    }[]
  ).map((r) => ({
    scope: r.scope,
    scopeKey: r.scope_key,
    blockedUntil: new Date(r.blocked_until).toISOString(),
    reasonCode: r.reason_code,
    feature: r.feature,
    competition: r.competition,
  }));
  return { budgets: budgets.sort((a, b) => b.monthlyUsd - a.monthlyUsd), backoffs };
}

export async function alertBudgetBackoffs(now = new Date()): Promise<number> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as SupabaseClient;
    const { budgets, backoffs } = await readBudgetState(db);
    const alerts = budgetAlerts(budgets, backoffs, now);
    for (const a of alerts) {
      await raiseAdminAlert({
        kind: BUDGET_ALERT_KIND,
        key: a.key,
        title: a.title,
        body: a.body,
        severity: a.severity,
        tab: "pfieLearning",
      });
    }
    try {
      await clearResolvedAlerts(
        BUDGET_ALERT_KIND,
        alerts.map((a) => a.key),
      );
    } catch (error) {
      console.error(
        "clearing budget alerts failed",
        error instanceof Error ? error.message : String(error),
      );
    }
    return alerts.length;
  } catch (error) {
    console.error(
      "budget alert check failed",
      error instanceof Error ? error.message : String(error),
    );
    return 0;
  }
}
