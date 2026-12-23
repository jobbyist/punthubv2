import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Charges due auto top-ups (A6). Every decision (threshold, monthly cap, breaks, failures, charge lock) is made by the
 * database function auto_topup_claim(), under a lock, so a repeat or overlapping run cannot charge twice. Crediting
 * happens only when PayFast confirms through the notification route. Does nothing while app_settings.auto_topup_enabled
 * is 'false'. Scheduled by pg_cron every 10 minutes between 06:00 and 21:59 SAST.
 *
 *   GET /api/cron/auto-topup           charges due members
 *   GET /api/cron/auto-topup?dry=1     counts candidates, charges nothing
 */
const MAX_PER_RUN = 25;

export const Route = createFileRoute("/api/cron/auto-topup")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        const { payfastConfig, chargeAdhoc } = await import("@/lib/payfast.server");
        const cfg = payfastConfig();
        if (!cfg)
          return Response.json({ ok: false, error: "payfast_not_configured" }, { status: 503 });
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const rpc = db.rpc.bind(db) as unknown as (
          fn: string,
          args?: object,
        ) => Promise<{ data: unknown; error: { message: string } | null }>;

        const { data: on } = await rpc("auto_topup_available");
        if (on !== true) return Response.json({ ok: true, enabled: false });
        const { data: cands, error } = await rpc("auto_topup_candidates", { p_limit: MAX_PER_RUN });
        if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
        const users = ((cands ?? []) as { user_id: string }[]).map((c) => c.user_id);
        if (new URL(request.url).searchParams.get("dry") === "1")
          return Response.json({ ok: true, enabled: true, candidates: users.length });

        let charged = 0;
        const skipped: Record<string, number> = {};
        let failed = 0;
        for (const userId of users) {
          const { data: claim } = await rpc("auto_topup_claim", { p_user: userId });
          const c = claim as {
            status: string;
            reason?: string;
            order?: string;
            token?: string;
            amountCents?: number;
            credits?: number;
          } | null;
          if (!c || c.status !== "ok" || !c.order || !c.token || !c.amountCents) {
            const r = c?.reason ?? "unknown";
            skipped[r] = (skipped[r] ?? 0) + 1;
            continue;
          }
          const accepted = await chargeAdhoc(cfg, {
            token: c.token,
            amountCents: c.amountCents,
            orderId: c.order,
            itemName: `Puntr credits: ${c.credits}`,
          }).catch(() => false);
          if (accepted) {
            charged += 1;
          } else {
            failed += 1;
            // PayFast refused the request: this attempt failed (the database counts it and pauses after two in a row).
            await db
              .from("payment_orders" as never)
              .update({ status: "failed" } as never)
              .eq("id", c.order)
              .eq("status", "pending");
          }
        }
        return Response.json({ ok: true, enabled: true, charged, failed, skipped });
      },
    },
  },
});
