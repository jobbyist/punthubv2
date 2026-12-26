import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Pre-match reference odds from The Odds API (src/lib/odds/odds-api.ts). At 07:15, 12:15 and 17:15 SAST.
 * Reads a licensed data API only, never a bookmaker website, inside its free plan. Off unless
 * ODDS_AUTOMATION_ENABLED=true, ODDS_API_KEY is set and the bookmaker is approved in the bookmaker register.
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
        const { createCreditsLeft, createOddsApiFetch, runOddsApiSync } =
          await import("@/lib/odds/odds-api");
        const { claimOddsApiRead } = await import("@/lib/odds/store.server");
        try {
          const store = await createOddsStore();
          const report = await runOddsApiSync({
            ...store,
            fetchOdds: createOddsApiFetch(apiKey),
            creditsLeft: createCreditsLeft(apiKey),
            claim: claimOddsApiRead,
          });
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
