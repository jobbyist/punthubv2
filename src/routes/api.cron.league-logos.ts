import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Stores the official logo for every covered competition (SofaScore tournament logo, ids found with Parallel Search)
 * in our storage and `league_logos`. pg_cron weekly; `?force=1` refreshes stored logos, `?only=a,b` limits the keys.
 */
export const Route = createFileRoute("/api/cron/league-logos")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        const url = new URL(request.url);
        const force = url.searchParams.get("force") === "1";
        const only = url.searchParams
          .get("only")
          ?.split(",")
          .map((k) => k.trim())
          .filter((k) => /^[a-z0-9-]{2,40}$/.test(k));
        try {
          const { runLeagueLogoJob } = await import("@/lib/badges/league-logos.server");
          return Response.json({
            ok: true,
            ...(await runLeagueLogoJob(force, only?.length ? only : undefined)),
          });
        } catch (error) {
          console.error("league-logos: run failed", error);
          return Response.json({ ok: false, error: "run_failed" }, { status: 500 });
        }
      },
    },
  },
});
