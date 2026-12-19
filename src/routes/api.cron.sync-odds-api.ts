import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Pre-match reference odds from The Odds API (src/lib/odds/odds-api.ts). Once a day at 07:15 SAST. Reads a licensed
 * data API only, never a bookmaker website. Off unless ODDS_AUTOMATION_ENABLED=true, ODDS_API_KEY is set and the
 * bookmaker is approved in the bookmaker permission register.
 */
export const Route = createFileRoute("/api/cron/sync-odds-api")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;

        const env = process.env;
        if (env["ODDS_AUTOMATION_ENABLED"] !== "true") {
          return Response.json({ ok: true, disabled: true, reason: "odds_automation_disabled" });
        }
        const apiKey = env["ODDS_API_KEY"]?.trim();
        if (!apiKey) {
          return Response.json({ ok: true, disabled: true, reason: "odds_api_key_not_set" });
        }
        const { createOddsStore } = await import("@/lib/odds/store.server");
        const { createOddsApiFetch, runOddsApiSync } = await import("@/lib/odds/odds-api");
        try {
          const store = await createOddsStore();
          const report = await runOddsApiSync({ ...store, fetchOdds: createOddsApiFetch(apiKey) });
          console.info("sync-odds-api", JSON.stringify(report));
          return Response.json({ ok: true, ...report });
        } catch (error) {
          console.error("sync-odds-api failed", error instanceof Error ? error.message : error);
          return Response.json({ ok: false, error: "sync_failed" }, { status: 500 });
        }
      },
    },
  },
});
