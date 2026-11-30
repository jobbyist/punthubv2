import { createFileRoute } from "@tanstack/react-router";
import * as webpush from "web-push";

const BATCH = 20;
type Delivery = {
  id: number;
  event_id: string;
  user_id: string;
  attempt_count: number;
  title: string | null;
  message: string | null;
  target_url: string | null;
  category: string | null;
};

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export const Route = createFileRoute("/api/cron/personalized-push")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
        const publicKey = process.env["VAPID_PUBLIC_KEY"];
        const privateKey = process.env["VAPID_PRIVATE_KEY"];
        if (!publicKey || !privateKey)
          return json({ ok: false, error: "vapid_not_configured" }, 503);
        webpush.setVapidDetails(
          process.env["VAPID_SUBJECT"] || "mailto:support@puntr.co.za",
          publicKey,
          privateKey,
        );

        const { data, error } = await db.rpc("claim_personalized_push_deliveries", {
          p_limit: BATCH,
        });
        if (error) {
          console.error("personalized-push claim query failed", error.message);
          return json({ ok: false, error: "queue_read_failed" }, 500);
        }

        const rows = (data ?? []) as unknown as Delivery[];
        let sent = 0;
        let suppressed = 0;
        let retried = 0;
        let failed = 0;
        for (const row of rows) {
          const event = row;
          if (!event.title || !event.message || !event.category) {
            await db
              .from("notification_channel_deliveries")
              .update({
                status: "failed",
                last_error: "missing_event",
                error_code: "missing_event",
                claimed_at: null,
                updated_at: new Date().toISOString(),
              })
              .eq("id", row.id);
            failed++;
            continue;
          }

          const [{ data: profile }, { data: preference }, { data: consent }] = await Promise.all([
            db.from("profiles").select("is_banned").eq("id", row.user_id).maybeSingle(),
            db
              .from("notification_preferences")
              .select("push_enabled,categories,timezone,quiet_hours_start,quiet_hours_end")
              .eq("user_id", row.user_id)
              .maybeSingle(),
            db
              .from("consent_records")
              .select("granted")
              .eq("user_id", row.user_id)
              .eq("purpose", "push_notifications")
              .order("seq", { ascending: false })
              .limit(1)
              .maybeSingle(),
          ]);
          if (
            !profile ||
            profile.is_banned ||
            !preference?.push_enabled ||
            !(preference.categories ?? []).includes(event.category) ||
            consent?.granted !== true
          ) {
            await db
              .from("notification_channel_deliveries")
              .update({
                status: "suppressed",
                error_code: "consent_or_preference_changed",
                claimed_at: null,
                updated_at: new Date().toISOString(),
              })
              .eq("id", row.id);
            suppressed++;
            continue;
          }

          const { data: nextAllowed, error: quietError } = await db.rpc(
            "notification_next_delivery_at",
            {
              p_user_id: row.user_id,
              p_requested_at: new Date().toISOString(),
            },
          );
          if (quietError) {
            await db
              .from("notification_channel_deliveries")
              .update({
                status: "queued",
                scheduled_at: new Date(Date.now() + 5 * 60_000).toISOString(),
                claimed_at: null,
                last_error: "quiet_hours_check_unavailable",
                updated_at: new Date().toISOString(),
              })
              .eq("id", row.id);
            retried++;
            continue;
          }
          if (nextAllowed && new Date(String(nextAllowed)).getTime() > Date.now()) {
            await db
              .from("notification_channel_deliveries")
              .update({
                status: "queued",
                scheduled_at: nextAllowed,
                claimed_at: null,
                updated_at: new Date().toISOString(),
              })
              .eq("id", row.id);
            continue;
          }

          const { data: subscriptions, error: subscriptionError } = await db
            .from("push_subscriptions")
            .select("id,endpoint,p256dh,auth")
            .eq("user_id", row.user_id)
            .eq("enabled", true);
          if (subscriptionError || !subscriptions?.length) {
            await db
              .from("notification_channel_deliveries")
              .update({
                status: "suppressed",
                error_code: "no_active_subscription",
                claimed_at: null,
                updated_at: new Date().toISOString(),
              })
              .eq("id", row.id);
            suppressed++;
            continue;
          }

          const destination =
            event.target_url &&
            event.target_url.startsWith("/") &&
            !event.target_url.startsWith("//")
              ? event.target_url
              : "/predictions";
          const payload = JSON.stringify({
            title: event.title.slice(0, 120),
            body: event.message.slice(0, 220),
            url: destination,
            tag: "puntr-event-" + row.event_id,
          });
          const results = await Promise.all(
            subscriptions.map(async (subscription) => {
              try {
                await webpush.sendNotification(
                  {
                    endpoint: subscription.endpoint,
                    keys: { p256dh: subscription.p256dh, auth: subscription.auth },
                  },
                  payload,
                  { TTL: 86_400 },
                );
                return { subscription, ok: true, statusCode: 201, message: null as string | null };
              } catch (sendError) {
                const statusCode =
                  typeof sendError === "object" && sendError !== null && "statusCode" in sendError
                    ? Number((sendError as { statusCode: unknown }).statusCode)
                    : 0;
                return {
                  subscription,
                  ok: false,
                  statusCode,
                  message:
                    sendError instanceof Error
                      ? sendError.message.slice(0, 300)
                      : "delivery_failed",
                };
              }
            }),
          );
          for (const result of results) {
            if (result.ok) continue;
            if (result.statusCode === 404 || result.statusCode === 410) {
              await db.from("push_subscriptions").delete().eq("id", result.subscription.id);
            }
          }
          if (results.some((result) => result.ok)) {
            await db
              .from("notification_channel_deliveries")
              .update({
                status: "sent",
                error_code: null,
                last_error: null,
                claimed_at: null,
                updated_at: new Date().toISOString(),
              })
              .eq("id", row.id);
            sent++;
          } else {
            const attempt = row.attempt_count;
            const retryable = results.some(
              (result) =>
                result.statusCode === 0 ||
                result.statusCode === 408 ||
                result.statusCode === 429 ||
                result.statusCode >= 500,
            );
            if (retryable && attempt < 4) {
              const delayMinutes = Math.min(60, 5 * 2 ** (attempt - 1));
              await db
                .from("notification_channel_deliveries")
                .update({
                  status: "queued",
                  attempt_count: attempt,
                  scheduled_at: new Date(Date.now() + delayMinutes * 60_000).toISOString(),
                  error_code: String(results[0]?.statusCode ?? "network_error"),
                  last_error: results[0]?.message ?? "delivery_failed",
                  claimed_at: null,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", row.id);
              retried++;
            } else {
              await db
                .from("notification_channel_deliveries")
                .update({
                  status: "failed",
                  attempt_count: attempt,
                  error_code: String(results[0]?.statusCode ?? "delivery_failed"),
                  last_error: results[0]?.message ?? "delivery_failed",
                  claimed_at: null,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", row.id);
              failed++;
            }
          }
        }

        await db
          .from("notification_channel_deliveries")
          .update({
            status: "sent",
            claimed_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq("channel", "in_app")
          .eq("status", "queued")
          .lte("scheduled_at", new Date().toISOString());

        return json({ ok: true, claimed: rows.length, sent, suppressed, retried, failed });
      },
    },
  },
});
