import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Queues the scheduled ambassador messages, then emails what is due. The database keeps one row per event, so
 * nothing is queued twice, and claims nothing while ambassador emails are switched off in Admin > Marketing.
 */
export const Route = createFileRoute("/api/cron/ambassador-messages")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as SupabaseClient;
        const scheduled = await db.rpc("ambassador_scheduled_messages");
        if (scheduled.error)
          console.error("ambassador-messages: scheduling failed", scheduled.error.message);
        if (process.env["EMAIL_DAILY_CAP"] === "0")
          return Response.json({ ok: !scheduled.error, paused: true, sent: 0 });

        const { data, error } = await db.rpc("ambassador_claim_messages", { p_limit: 10 });
        if (error) {
          console.error("ambassador-messages: claim failed", error.message);
          return Response.json({ ok: false, error: "claim_failed" }, { status: 500 });
        }
        const { sendViaResend, isEmailQuotaStop } = await import("@/lib/email/resend.server");
        const { ambassadorEmail, retryMinutes } = await import("@/lib/ambassadors/messages");
        const { PARTNERS_EMAIL } = await import("@/lib/ambassadors/library");

        type Row = {
          id: string;
          event: string;
          data: Record<string, unknown> | null;
          dedupe_key: string;
          attempts: number;
          name: string;
          email: string | null;
          referral_code: string | null;
          discount_code: string | null;
          trial_start: string | null;
          trial_end: string | null;
        };
        let sent = 0;
        let failed = 0;
        let quota = false;
        for (const row of (data ?? []) as Row[]) {
          const save = async (values: Record<string, unknown>) => {
            const result = await db
              .from("ambassador_messages")
              .update({ claimed_at: null, ...values })
              .eq("id", row.id);
            if (result.error)
              console.error("ambassador-messages: update failed", result.error.message);
          };
          if (quota) {
            await save({ attempts: row.attempts - 1 });
            continue;
          }
          const mail = ambassadorEmail({
            event: row.event,
            name: row.name,
            data: row.data ?? {},
            referralCode: row.referral_code,
            discountCode: row.discount_code,
            trialStart: row.trial_start,
            trialEnd: row.trial_end,
          });
          if (!mail || !row.email) {
            await save({
              email_status: "skipped",
              last_error: mail ? "no_address" : "no_template",
            });
            continue;
          }
          const result = await sendViaResend(
            {
              to: [row.email],
              reply_to: PARTNERS_EMAIL,
              subject: mail.subject,
              html: mail.html,
              text: mail.text,
            },
            { emailKey: "ambassador_update", idempotencyKey: `ambassador-${row.dedupe_key}` },
          ).catch((cause: unknown) => ({ ok: false as const, status: 0, body: String(cause) }));
          if (result.ok) {
            sent += 1;
            await save({
              email_status: "sent",
              sent_at: new Date().toISOString(),
              last_error: null,
            });
          } else if (isEmailQuotaStop(result)) {
            quota = true;
            await save({ attempts: row.attempts - 1 });
          } else {
            failed += 1;
            await save({
              email_status: "failed",
              last_error: `${result.status} ${result.body}`.slice(0, 300),
              next_attempt_at: new Date(
                Date.now() + retryMinutes(row.attempts) * 60_000,
              ).toISOString(),
            });
          }
        }
        return Response.json({ ok: !scheduled.error, sent, failed });
      },
    },
  },
});
