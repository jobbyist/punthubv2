import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Builds versioned Match Card feature snapshots from PFIE, sourced match write-ups,
 * opted-in aggregate member consensus and eligible Polymarket quotes.
 */
export const Route = createFileRoute("/api/cron/pfie-match-model-ingest")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        if (process.env["PFIE_MATCH_MODEL_ENABLED"] !== "true") {
          return Response.json({
            ok: true,
            disabled: true,
            reason: "match_model_feature_flag_off",
          });
        }
        try {
          const { runPfieMatchModelIngestion } =
            await import("@/lib/pfie/match-model/ingest.server");
          return Response.json(await runPfieMatchModelIngestion());
        } catch (error) {
          console.error(
            "pfie-match-model-ingest failed",
            error instanceof Error ? error.message : "unknown_error",
          );
          return Response.json(
            { ok: false, error: "pfie_match_model_ingest_failed" },
            { status: 500 },
          );
        }
      },
    },
  },
});
