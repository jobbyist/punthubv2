import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/** Recent Betway Premiership headlines for the PSL hub. pg_cron every 3 hours (`20261219140000_psl_news.sql`). */
export const Route = createFileRoute("/api/cron/psl-news")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        try {
          const { runPslNewsJob } = await import("@/lib/competitions/psl-news.server");
          return Response.json({ ok: true, ...(await runPslNewsJob()) });
        } catch (error) {
          console.error("psl-news: run failed", error);
          return Response.json({ ok: false, error: "run_failed" }, { status: 500 });
        }
      },
    },
  },
});
