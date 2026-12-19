import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Free PUNT AI previews for upcoming Betway Premiership matches. pg_cron at 07:15 and 17:15 SAST
 * (`20261219110000_psl_home.sql`). `?limit=N` (max 12) caps the previews written in one run.
 */
export const Route = createFileRoute("/api/cron/psl-previews")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        const url = new URL(request.url);
        const limit = Math.min(12, Math.max(1, Number(url.searchParams.get("limit")) || 8));
        try {
          const { runPslPreviewJob } = await import("@/lib/competitions/psl-previews.server");
          return Response.json({ ok: true, ...(await runPslPreviewJob(limit)) });
        } catch (error) {
          console.error("psl-previews: run failed", error);
          return Response.json({ ok: false, error: "run_failed" }, { status: 500 });
        }
      },
    },
  },
});
