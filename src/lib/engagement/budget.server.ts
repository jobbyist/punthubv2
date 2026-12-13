/** Reads today's Resend usage and raises the Admin alert at 80 percent of Puntr's daily cap. Server only. */
import type { SupabaseClient } from "@supabase/supabase-js";

import { clearResolvedAlerts, raiseAdminAlert } from "@/lib/admin-alerts.server";

import { EMAIL_LIMITS, RESEND_DAILY_CAP, shouldAlert } from "./budget";

export const EMAIL_BUDGET_ALERT_KIND = "email_budget";

/** Emails sent through Resend today (UTC day, the same day Resend resets on). */
export async function resendUsedToday(db: SupabaseClient, now = new Date()): Promise<number> {
  const day = now.toISOString().slice(0, 10);
  const { data, error } = await db
    .from("content_api_usage")
    .select("calls")
    .eq("provider", "resend")
    .eq("day", day)
    .maybeSingle();
  if (error) throw error;
  return Number((data as { calls?: number } | null)?.calls ?? 0);
}

export async function checkEmailBudget(
  db: SupabaseClient,
  used: number,
  now = new Date(),
): Promise<void> {
  const day = now.toISOString().slice(0, 10);
  if (!shouldAlert(used)) {
    await clearResolvedAlerts(EMAIL_BUDGET_ALERT_KIND, []);
    return;
  }
  await raiseAdminAlert({
    kind: EMAIL_BUDGET_ALERT_KIND,
    key: `email-budget:${day}`,
    title: "Email budget is at 80 percent",
    body: `${used} of ${RESEND_DAILY_CAP} Resend emails used today (free plan: ${EMAIL_LIMITS.resend.perDay} a day, ${EMAIL_LIMITS.resend.perMonth} a month). Marketing and digests wait first; service, transactional and sign-in emails keep sending, and Brevo (${EMAIL_LIMITS.brevo.perDay} a day) takes the overflow. Nothing is dropped. Check Admin > Emails.`,
    severity: "warning",
    tab: "emails",
  });
}
