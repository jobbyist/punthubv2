/**
 * Flags every match whose picks are still open 30 minutes after full time. The alert always appears in the admin
 * banner (and clears itself once the picks are graded). The support-inbox email is separate and stays off until an
 * admin switches it on in Admin > PFIE (ops_settings.settlement_overdue_alerts). Match details only, no member
 * data. A failure here never affects result syncing.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { clearResolvedAlerts, raiseAdminAlert } from "@/lib/admin-alerts.server";
import { notifySupportOnce } from "@/lib/support-notify.server";

import { SETTLEMENT_TARGET_MIN, summariseSettlement, type SlaRow } from "./settlement-sla";

export const OVERDUE_ALERT_KIND = "pfie_settlement_overdue";

export async function alertOverdueSettlements(now = new Date()): Promise<number> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as SupabaseClient;
    const { data, error } = await db.rpc("settlement_sla", { p_days: 2 });
    if (error) throw error;
    const { overdue } = summariseSettlement((data ?? []) as SlaRow[], now);
    for (const f of overdue) {
      await raiseAdminAlert(adminOverdueAlert(f));
    }
    const { data: setting } = await db
      .from("ops_settings")
      .select("enabled")
      .eq("key", "settlement_overdue_alerts")
      .maybeSingle();
    if ((setting as { enabled?: boolean } | null)?.enabled) {
      for (const f of overdue) {
        await notifySupportOnce(overdueAlert(f));
      }
    }
    // Clearing graded matches is housekeeping: its failure must not stop the alerts or emails above.
    try {
      await clearResolvedAlerts(
        OVERDUE_ALERT_KIND,
        overdue.map((f) => `settlement-overdue:${f.fixtureId}`),
      );
    } catch (error) {
      console.error(
        "clearing resolved alerts failed",
        error instanceof Error ? error.message : String(error),
      );
    }
    return overdue.length;
  } catch (error) {
    console.error(
      "settlement overdue alert failed",
      error instanceof Error ? error.message : String(error),
    );
    return 0;
  }
}

/** The alert, kept separate so its wording can be previewed and tested. */
export function overdueAlert(f: {
  fixtureId: string;
  competition: string;
  home: string;
  away: string;
  kickoffAt: string;
  status: string;
  open: number;
  minutesOpen: number | null;
}) {
  return {
    event: "settlement_overdue",
    key: `settlement-overdue:${f.fixtureId}`,
    subject: `Picks not graded ${SETTLEMENT_TARGET_MIN} min after full time: ${f.home} v ${f.away}`,
    rows: [
      ["Match", `${f.home} v ${f.away}`],
      ["Competition", f.competition],
      ["Kick-off (UTC)", f.kickoffAt.replace("T", " ").slice(0, 16)],
      ["Fixture status", f.status],
      ["Open picks", String(f.open)],
      ["Minutes past full time", String(f.minutesOpen ?? "")],
      [
        "Where to look",
        "Admin > PFIE > Settlement time, and the latest results runs for this competition",
      ],
    ] as [string, string][],
  };
}

/** The in-admin alert for the same match. Opens the PFIE tab. */
export function adminOverdueAlert(f: Parameters<typeof overdueAlert>[0]) {
  const picks = f.open === 1 ? "1 open pick" : `${f.open} open picks`;
  return {
    kind: OVERDUE_ALERT_KIND,
    key: `settlement-overdue:${f.fixtureId}`,
    title: `Not graded yet: ${f.home} v ${f.away}`,
    body: `${picks}, ${f.minutesOpen ?? "?"} min past full time (${f.competition}). The target is ${SETTLEMENT_TARGET_MIN} min. See Settlement time in this tab and the latest results runs.`,
    severity: "warning" as const,
    tab: "pfieLearning",
  };
}
