import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Live scores poller, called every minute (pg_cron -> invoke_cron). Display only: it never touches picks, grading
 * or PFIE settlement. Returns at once when the kill switch is off or no fixture is in play.
 */
export const Route = createFileRoute("/api/cron/live-scores")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        try {
          const { runLiveScorePoll } = await import("@/lib/live-scores/poller");
          const { createLiveStore, liveStaleAlert } =
            await import("@/lib/live-scores/store.server");
          const { espnFeedsFor } = await import("@/lib/pfie/espn");
          const { parseLeagueIds } = await import("@/lib/sports/competitions");
          const key = process.env["SPORTS_API_KEY"]?.trim();
          const report = await runLiveScorePoll({
            store: createLiveStore(),
            espnFeedsFor,
            apiSports: key
              ? { key, leagueIds: parseLeagueIds(process.env["SPORTS_LEAGUE_IDS"]) }
              : null,
            alert: liveStaleAlert,
          });
          // Optional goal and full-time alerts: off unless the admin switch and a member's opt-in are both on.
          const alerts = await (
            await import("@/lib/live-scores/alerts.server")
          )
            .runLiveAlerts()
            .catch((error: unknown) => {
              console.error(
                "live-alerts failed",
                error instanceof Error ? error.message : String(error),
              );
              return { events: 0, notified: 0, error: true };
            });
          return Response.json({ ...report, alerts });
        } catch (error) {
          console.error(
            "live-scores poll failed",
            error instanceof Error ? error.message : String(error),
          );
          return Response.json({ ok: false, error: "poll_failed" }, { status: 500 });
        }
      },
    },
  },
});
