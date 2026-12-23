import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/** Prices every upcoming football match (see src/lib/odds/engine). Protected by CRON_SECRET. */
export const Route = createFileRoute("/api/cron/price-fixtures")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        try {
          const { priceFixtures } = await import("@/lib/odds/engine/job.server");
          return Response.json({ ok: true, ...(await priceFixtures()) });
        } catch (error) {
          console.error("price-fixtures failed", error instanceof Error ? error.message : error);
          return Response.json({ ok: false, error: "pricing_failed" }, { status: 500 });
        }
      },
    },
  },
});
