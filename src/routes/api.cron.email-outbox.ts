import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Sends queued emails (admin messages, account notices, later marketing) in small batches. Every send claims the
 * shared `resend` quota, so this job, the Founding sequences and the service emails together never pass Puntr's
 * daily cap; what is left waits for the next run or the next day. pg_cron: every 15 minutes, 07:00 to 19:59 SAST.
 */
const BATCH = 15;

export const Route = createFileRoute("/api/cron/email-outbox")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        if (process.env["EMAIL_DAILY_CAP"] === "0")
          return Response.json({ ok: true, paused: true, sent: 0 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { sendViaResend, isEmailQuotaStop, REPLY_TO } =
          await import("@/lib/email/resend.server");
        const { outboxEmail } = await import("@/lib/email/outbox");
        const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;

        const { data: batch, error } = await db.rpc("email_outbox_claim", { p_limit: BATCH });
        if (error) {
          console.error("email-outbox: claim failed", error.message);
          return Response.json({ ok: false, error: "claim_failed" }, { status: 500 });
        }
        const rows = (batch ?? []) as {
          id: string;
          user_id: string | null;
          to_email: string | null;
          subject: string;
          body: string;
          kind: string;
          event_key: string | null;
        }[];

        let sent = 0;
        let failed = 0;
        let stopped = false;
        for (const row of rows) {
          const personalizedId = row.event_key?.startsWith("personalized:")
            ? row.event_key.slice("personalized:".length)
            : null;
          if (personalizedId && row.user_id) {
            const [{ data: event }, { data: preference }, { data: consent }] = await Promise.all([
              db
                .from("personalized_notification_events")
                .select("category")
                .eq("id", personalizedId)
                .eq("user_id", row.user_id)
                .maybeSingle(),
              db
                .from("notification_preferences")
                .select("email_enabled,categories")
                .eq("user_id", row.user_id)
                .maybeSingle(),
              db
                .from("consent_records")
                .select("granted")
                .eq("user_id", row.user_id)
                .eq("purpose", "marketing_email")
                .order("seq", { ascending: false })
                .limit(1)
                .maybeSingle(),
            ]);
            const { data: profile } = await db
              .from("profiles")
              .select("is_banned,marketing_opt_in")
              .eq("id", row.user_id)
              .maybeSingle();
            const allowed = Boolean(
              event &&
              preference?.email_enabled &&
              (preference.categories ?? []).includes(event.category) &&
              profile &&
              !profile.is_banned &&
              (event.category !== "marketing" ||
                (profile.marketing_opt_in && consent?.granted === true)),
            );
            if (!allowed) {
              await db
                .from("email_outbox")
                .update({ status: "cancelled", last_error: "preference_or_consent_withdrawn" })
                .eq("id", row.id);
              await db
                .from("notification_channel_deliveries")
                .update({
                  status: "suppressed",
                  error_code: "preference_or_consent_withdrawn",
                  updated_at: new Date().toISOString(),
                })
                .eq("event_id", personalizedId)
                .eq("channel", "email");
              continue;
            }
            const { data: nextAllowed, error: quietError } = await db.rpc(
              "notification_next_delivery_at",
              {
                p_user_id: row.user_id,
                p_requested_at: new Date().toISOString(),
              },
            );
            if (
              quietError ||
              (nextAllowed && new Date(String(nextAllowed)).getTime() > Date.now())
            ) {
              const deferUntil = quietError
                ? new Date(Date.now() + 5 * 60_000).toISOString()
                : nextAllowed;
              await db.from("email_outbox").update({ not_before: deferUntil }).eq("id", row.id);
              const left = rows.slice(rows.indexOf(row)).map((item) => item.id);
              const { error: releaseError } = await db.rpc("email_outbox_release", { p_ids: left });
              if (releaseError)
                console.error("email-outbox quiet-hours release failed", releaseError.message);
              stopped = true;
              break;
            }
          }
          let to = row.to_email;
          if (!to && row.user_id) {
            const { data: user } = await supabaseAdmin.auth.admin.getUserById(row.user_id);
            to = user.user?.email ?? null;
          }
          if (!to) {
            await db
              .from("email_outbox")
              .update({ status: "skipped", last_error: "no address" })
              .eq("id", row.id);
            if (personalizedId)
              await db
                .from("notification_channel_deliveries")
                .update({
                  status: "suppressed",
                  error_code: "no_email_address",
                  updated_at: new Date().toISOString(),
                })
                .eq("event_id", personalizedId)
                .eq("channel", "email");
            continue;
          }
          const { html, text } = outboxEmail(row.subject, row.body);
          const res = await sendViaResend({
            to,
            subject: row.subject,
            html,
            text,
            reply_to: REPLY_TO,
          });
          if (isEmailQuotaStop(res)) {
            // Put this one and the rest of the batch back for the next run.
            const left = rows.slice(rows.indexOf(row)).map((r) => r.id);
            // Release them without using up an attempt: the cap stopped them, not a failed send.
            const { error: releaseError } = await db.rpc("email_outbox_release", { p_ids: left });
            if (releaseError) console.error("email-outbox release failed", releaseError.message);
            stopped = true;
            break;
          }
          if (res.ok) {
            sent++;
            await db
              .from("email_outbox")
              .update({ status: "sent", sent_at: new Date().toISOString(), last_error: null })
              .eq("id", row.id);
            if (personalizedId)
              await db
                .from("notification_channel_deliveries")
                .update({ status: "sent", updated_at: new Date().toISOString() })
                .eq("event_id", personalizedId)
                .eq("channel", "email");
          } else {
            failed++;
            await db
              .from("email_outbox")
              .update({ status: "failed", last_error: `${res.status} ${res.body}`.slice(0, 300) })
              .eq("id", row.id);
            if (personalizedId)
              await db
                .from("notification_channel_deliveries")
                .update({
                  status: "failed",
                  last_error: `${res.status}`.slice(0, 100),
                  error_code: String(res.status),
                  updated_at: new Date().toISOString(),
                })
                .eq("event_id", personalizedId)
                .eq("channel", "email");
          }
        }
        console.info(
          "email-outbox",
          JSON.stringify({ claimed: rows.length, sent, failed, stopped }),
        );
        return Response.json({ ok: true, claimed: rows.length, sent, failed, stopped });
      },
    },
  },
});
