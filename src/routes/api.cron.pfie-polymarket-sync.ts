import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Read-only Polymarket ingestion. Protected by CRON_SECRET and disabled unless both
 * PFIE_POLYMARKET_INGESTION_ENABLED and the database rights registry approve collection.
 * ?kind=discovery refreshes Gamma metadata; ?kind=orderbook records CLOB snapshots.
 */
export const Route = createFileRoute("/api/cron/pfie-polymarket-sync")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;

        const url = new URL(request.url);
        const requestedKind = url.searchParams.get("kind") ?? "discovery";
        if (requestedKind !== "discovery" && requestedKind !== "orderbook") {
          return Response.json({ ok: false, error: "invalid_sync_kind" }, { status: 400 });
        }
        if (process.env["PFIE_POLYMARKET_INGESTION_ENABLED"] !== "true") {
          return Response.json({ ok: true, disabled: true, reason: "ingestion_feature_flag_off" });
        }
        try {
          const { runPolymarketSync } = await import("@/lib/pfie/markets/sync.server");
          const competitionsParam = url.searchParams.get("competitions");
          const competitions = competitionsParam
            ? competitionsParam
                .split(",")
                .map((value) => value.trim())
                .filter(Boolean)
            : undefined;
          const report = await runPolymarketSync(requestedKind, competitions);
          return Response.json(report);
        } catch (error) {
          console.error(
            "pfie-polymarket-sync failed",
            error instanceof Error ? error.message : error,
          );
          return Response.json({ ok: false, error: "polymarket_sync_failed" }, { status: 500 });
        }
      },
    },
  },
});
