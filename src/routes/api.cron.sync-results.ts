import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

import { PFIE_LAUNCH_KEYS } from "@/lib/pfie/launch-scope";

export const Route = createFileRoute("/api/cron/sync-results")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;

        const url = new URL(request.url);
        const only = url.searchParams.get("only")?.split(",").filter(Boolean) as
          import("@/lib/sports/competitions").CompetitionKey[] | undefined;
        // feed=1: settlement from the free ESPN scoreboard only (no Parallel), every two minutes. Implies priority.
        const feedOnly = url.searchParams.get("feed") === "1";
        const priority = feedOnly || url.searchParams.get("priority") === "1";
        const force = url.searchParams.get("force") === "1" && Boolean(only?.length);
        try {
          const { createSportsProvider } = await import("@/lib/sports/select.server");
          const provider = await createSportsProvider();
          if (!provider)
            return Response.json(
              { ok: false, error: "sports_api_not_configured" },
              { status: 503 },
            );

          const { olderOpenPicksDue, syncResults } = await import("@/lib/sports/sync.server");
          const { createFixtureStore } = await import("@/lib/sports/store.server");
          // Settle as soon as a competition's results are saved; the two-minute settle job remains the backstop.
          const settleNow = async () => {
            try {
              const { runSettlement } = await import("@/lib/settle.server");
              const { createSettlementStore } = await import("@/lib/settlement-store.server");
              await runSettlement(createSettlementStore());
              const { runDuelSettlement } = await import("@/lib/duels");
              const { createDuelSettleStore } = await import("@/lib/duels-store.server");
              await runDuelSettlement(createDuelSettleStore());
            } catch (error) {
              console.error("settlement after results failed", error);
            }
          };

          const now = new Date();
          const report = await syncResults(provider, createFixtureStore(), now, {
            // Older matches with open picks take turns; a run started by hand always looks at them.
            withOlder: force || Boolean(only?.length) || olderOpenPicksDue(now),
            ...(only?.length ? { only } : {}),
            ...(force ? { force: true } : {}),
            concurrency: 4,
            createWorker: async () => (await createSportsProvider())!,
            ...(feedOnly
              ? { priority: true, feedOnly: true, budgetMs: 45_000, afterUpsert: settleNow }
              : priority
                ? { priority: true, budgetMs: 70_000, afterUpsert: settleNow }
                : { budgetMs: 200_000 }),
          });

          // Result observations are persisted by PFIE before this point. Immediately reconcile only the
          // launch competitions queried in this run, so independently verified history is not dependent
          // on a one-off manual database invocation. This is deliberately best-effort: history ingestion
          // failure must not block fixture publication or the settlement worker.
          const historyIngest: Record<string, number | string> = {};
          const standingsCorrections: Record<string, number | string> = {};
          if (provider.name === "pfie" && report.competitionKeys?.length) {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            for (const key of report.competitionKeys.filter((k) =>
              (PFIE_LAUNCH_KEYS as readonly string[]).includes(k),
            )) {
              const { data, error } = await supabaseAdmin.rpc(
                "ingest_verified_pfie_observations_to_team_results",
                { p_competition_key: key },
              );
              if (error) {
                historyIngest[key] = `error: ${error.message}`;
                console.error("pfie verified history ingestion failed", key, error);
              } else {
                historyIngest[key] = Number(data ?? 0);
              }

              const { data: corrected, error: correctionError } = await supabaseAdmin.rpc(
                "reconcile_verified_standings_score_corrections",
                { p_competition_key: key },
              );
              standingsCorrections[key] = correctionError
                ? `error: ${correctionError.message}`
                : Number(corrected ?? 0);
            }
          }

          // Priority runs also look for matches with picks still open 30 minutes after full time (alert is off
          // until switched on in Admin > PFIE; one email per match).
          const overdueAlerts =
            priority && !feedOnly
              ? await (
                  await import("@/lib/pfie/settlement-alerts.server")
                ).alertOverdueSettlements()
              : 0;
          // Budget visibility (owner, 12 Dec 2026): database reads only, no provider call.
          const budgetAlerts =
            priority && !feedOnly
              ? await (await import("@/lib/pfie/budget-alerts.server")).alertBudgetBackoffs()
              : 0;

          const response = {
            mode: feedOnly ? "feed-finals" : priority ? "settlement-priority" : "standard",
            overdueAlerts,
            budgetAlerts,
            ...report,
            historyIngest,
            standingsCorrections,
          };
          console.info("sync-results", JSON.stringify(response));
          return Response.json(response);
        } catch (error) {
          console.error("sync-results failed", error);
          return Response.json({ ok: false, error: "sync_failed" }, { status: 500 });
        }
      },
    },
  },
});
