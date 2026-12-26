import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/** Tuesdays: closes last week's Puntr v the market and leaves its story in the Newsroom as a draft. CRON_SECRET. */
export const Route = createFileRoute("/api/cron/market-week")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        try {
          const { closeWeek } = await import("@/lib/market/week.server");
          return Response.json({ ok: true, ...(await closeWeek()) });
        } catch (error) {
          console.error("market-week failed", error instanceof Error ? error.message : error);
          return Response.json({ ok: false, error: "week_failed" }, { status: 500 });
        }
      },
    },
  },
});
