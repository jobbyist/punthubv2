import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

export const Route = createFileRoute("/api/cron/pfie-history-recovery")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;

        try {
          const { createSportsProvider } = await import("@/lib/sports/select.server");
          const provider = await createSportsProvider();
          if (!provider || provider.name !== "pfie") {
            return Response.json(
              { ok: false, error: "pfie_provider_not_configured" },
              { status: 503 },
            );
          }

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const now = new Date();
          const { data, error } = await supabaseAdmin.rpc("pfie_unreconciled_finished_fixtures", {
            p_lookback_days: 42,
            p_limit: 2,
          });
          if (error) throw error;

          type Candidate = {
            fixture_id: string;
            competition_key: import("@/lib/sports/competitions").CompetitionKey;
            competition: string;
            home: string;
            away: string;
            kickoff_at: string;
            home_score: number;
            away_score: number;
            accepted_publishers: number;
            attempts: number;
          };
          const candidates = (data ?? []) as Candidate[];
          if (candidates.length === 0) {
            return Response.json({
              ok: true,
              candidates: 0,
              processed: 0,
              providerCalls: 0,
              reconciled: 0,
              message: "no_verified_history_backlog",
            });
          }

          const byCompetition = new Map<Candidate["competition_key"], Candidate[]>();
          for (const candidate of candidates) {
            const group = byCompetition.get(candidate.competition_key) ?? [];
            group.push(candidate);
            byCompetition.set(candidate.competition_key, group);
          }

          const outcomes: Array<{
            competition: string;
            candidates: number;
            providerCalls: number;
            reconciled: number;
            skipped: number;
            error?: string;
          }> = [];
          let providerCalls = 0;
          let reconciled = 0;

          for (const [key, fixtures] of byCompetition) {
            let calls = 0;
            let skipped = 0;
            let providerError: string | null = null;

            try {
              const from = new Date(
                Math.min(...fixtures.map((fixture) => Date.parse(fixture.kickoff_at))),
              );
              const result = await provider.listResults(from, now, {
                only: [key],
                fixtures: fixtures.map((fixture) => ({
                  home: fixture.home,
                  away: fixture.away,
                  kickoffAt: fixture.kickoff_at,
                  homeScore: fixture.home_score,
                  awayScore: fixture.away_score,
                })),
                force: true,
                priority: true,
              });
              calls = result.calls;
              skipped = result.skipped.length;
            } catch (error) {
              providerError = error instanceof Error ? error.message : String(error);
              console.error("pfie history recovery source fetch failed", key, error);
            }

            // Ingest only if the existing database function's two-canonical-publisher gate passes.
            // This also safely picks up any corroborated observations saved before a source fetch failed.
            const { data: ingested, error: ingestError } = await supabaseAdmin.rpc(
              "ingest_verified_pfie_observations_to_team_results",
              { p_competition_key: key },
            );
            const ingestCount = ingestError ? 0 : Number(ingested ?? 0);
            if (ingestError)
              console.error("pfie history recovery ingestion failed", key, ingestError);

            const lastError = providerError ?? ingestError?.message ?? null;
            for (const fixture of fixtures) {
              const { error: attemptError } = await supabaseAdmin
                .from("pfie_history_recovery_attempts")
                .upsert(
                  {
                    fixture_id: fixture.fixture_id,
                    attempts: (fixture.attempts ?? 0) + 1,
                    last_attempt_at: now.toISOString(),
                    last_accepted_publishers: fixture.accepted_publishers ?? 0,
                    last_error: lastError,
                    updated_at: now.toISOString(),
                  },
                  { onConflict: "fixture_id" },
                );
              if (attemptError)
                console.error(
                  "pfie history recovery attempt audit failed",
                  fixture.fixture_id,
                  attemptError,
                );
            }

            providerCalls += calls;
            reconciled += ingestCount;
            outcomes.push({
              competition: key,
              candidates: fixtures.length,
              providerCalls: calls,
              reconciled: ingestCount,
              skipped,
              ...(lastError ? { error: lastError } : {}),
            });
          }

          const response = {
            ok: true,
            candidates: candidates.length,
            processed: candidates.length,
            providerCalls,
            reconciled,
            outcomes,
          };
          console.info("pfie-history-recovery", JSON.stringify(response));
          return Response.json(response);
        } catch (error) {
          console.error("pfie-history-recovery failed", error);
          return Response.json({ ok: false, error: "history_recovery_failed" }, { status: 500 });
        }
      },
    },
  },
});
