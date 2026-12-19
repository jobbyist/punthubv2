import { createFileRoute } from "@tanstack/react-router";
import * as webpush from "web-push";

import { REFERRAL_OFFER_KEY } from "@/lib/referral-offer";

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

const PUSH_TITLE = "Refer 3 friends and unlock festive rewards";
const PUSH_BODY =
  "Get 3 friends into the Festive League through your link by 21 Dec for a R50 voucher and 3 months of Puntr Pro.";

/**
 * The "Refer 3 friends" offer: once an admin asks for the announcement, writes the in-app pop-ups and queues the
 * email (via `referral_offer_announce`), then sends one push to invited members who turned push on for a device.
 */
export const Route = createFileRoute("/api/cron/referral-offer")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;

        const { data: offer, error } = await db
          .from("referral_offers")
          .select("key, league_id, announce_requested_at, announced_at, push_sent_at, ends_at")
          .eq("key", REFERRAL_OFFER_KEY)
          .maybeSingle();
        if (error || !offer) return json({ ok: false, error: "offer_not_found" }, 404);
        const o = offer as {
          key: string;
          league_id: string;
          announce_requested_at: string | null;
          announced_at: string | null;
          push_sent_at: string | null;
          ends_at: string;
        };
        if (!o.announce_requested_at)
          return json({ ok: true, waiting: "announcement_not_requested" });

        let announced = 0;
        if (!o.announced_at) {
          const { data, error: announceError } = await db.rpc("referral_offer_announce", {
            p_offer: o.key,
          });
          if (announceError) {
            console.error("referral offer announce failed", announceError.message);
            return json({ ok: false, error: "announce_failed" }, 500);
          }
          announced = Number(data ?? 0);
        }
        if (o.push_sent_at || Date.parse(o.ends_at) <= Date.now())
          return json({ ok: true, announced, push: "done" });

        const publicKey = process.env["VAPID_PUBLIC_KEY"];
        const privateKey = process.env["VAPID_PRIVATE_KEY"];
        if (!publicKey || !privateKey)
          return json({ ok: false, error: "vapid_not_configured" }, 503);
        webpush.setVapidDetails(
          process.env["VAPID_SUBJECT"] || "mailto:support@puntr.co.za",
          publicKey,
          privateKey,
        );

        const { data: audience } = await db
          .from("referral_offer_audience")
          .select("user_id")
          .eq("offer_key", o.key);
        const ids = ((audience ?? []) as { user_id: string }[]).map((a) => a.user_id);
        const allowed: string[] = [];
        for (const id of ids) {
          const { data: consent } = await db
            .from("consent_records")
            .select("granted")
            .eq("user_id", id)
            .eq("purpose", "push_notifications")
            .order("seq", { ascending: false })
            .limit(1)
            .maybeSingle();
          if ((consent as { granted: boolean } | null)?.granted === true) allowed.push(id);
        }
        const { data: league } = await db
          .from("leagues")
          .select("invite_code")
          .eq("id", o.league_id)
          .maybeSingle();
        const url = `/l/${(league as { invite_code: string } | null)?.invite_code ?? ""}`;
        const { data: subs } = allowed.length
          ? await db
              .from("push_subscriptions")
              .select("id, user_id, endpoint, p256dh, auth, profiles!inner(is_banned)")
              .eq("enabled", true)
              .eq("profiles.is_banned", false)
              .in("user_id", allowed)
          : { data: [] };
        const payload = JSON.stringify({
          title: PUSH_TITLE,
          body: PUSH_BODY,
          url,
          tag: `puntr-referral-offer-${o.key}`,
        });
        let sent = 0;
        let failed = 0;
        for (const s of (subs ?? []) as {
          id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
        }[]) {
          try {
            await webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              payload,
              { TTL: 86_400 },
            );
            sent++;
          } catch (sendError) {
            failed++;
            const code =
              typeof sendError === "object" && sendError !== null && "statusCode" in sendError
                ? Number((sendError as { statusCode: unknown }).statusCode)
                : 0;
            if (code === 404 || code === 410)
              await db.from("push_subscriptions").delete().eq("id", s.id);
          }
        }
        // Try again on the next run when every device failed (for example a VAPID or network problem).
        if (sent > 0 || failed === 0)
          await db
            .from("referral_offers")
            .update({ push_sent_at: new Date().toISOString() })
            .eq("key", o.key);
        return json({ ok: true, announced, push: { sent, failed } });
      },
    },
  },
});
