import { randomUUID } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {} from "@tanstack/react-start";

import { runSettlement, type PendingPick, type SettlementStore } from "@/lib/settle.server";

interface SyntheticPersona {
  persona_key: string;
  profile_id: string;
}

const SELECTIONS = ["home", "draw", "away"] as const;

function selectionForPersona(personaKey: string) {
  const hash = [...personaKey].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return SELECTIONS[hash % SELECTIONS.length]!;
}

function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[index]!.toFixed(2));
}

export const Route = createFileRoute("/api/cron/pfie-synthetic-settlement-sla")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;

        const url = new URL(request.url);
        const delayMinutes = Number(url.searchParams.get("delay_minutes") ?? 18);
        const requestedBatchSize = Number(url.searchParams.get("batch_size") ?? 50);
        const batchSize = Number.isInteger(requestedBatchSize)
          ? Math.min(50, Math.max(1, requestedBatchSize))
          : 50;
        const slug = url.searchParams.get("experiment_slug") ?? "puntr-30-day-synthetic-2026-11-27";

        if (!Number.isInteger(delayMinutes) || delayMinutes < 1 || delayMinutes > 60) {
          return Response.json(
            { ok: false, error: "delay_minutes_must_be_1_to_60" },
            { status: 400 },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as SupabaseClient;
        const { data: experiment, error: experimentError } = await db
          .from("synthetic_experiments")
          .select("id,status,starts_at,ends_at")
          .eq("slug", slug)
          .maybeSingle();

        if (experimentError || !experiment) {
          return Response.json({ ok: false, error: "experiment_not_found" }, { status: 404 });
        }
        const now = new Date();
        if (
          experiment.status !== "active" ||
          now < new Date(experiment.starts_at) ||
          now > new Date(experiment.ends_at)
        ) {
          return Response.json({ ok: false, error: "experiment_not_active" }, { status: 409 });
        }

        const { data: personaRows, error: personaError } = await db
          .from("synthetic_personas")
          .select("persona_key,profile_id")
          .eq("experiment_id", experiment.id)
          .eq("active", true)
          .not("profile_id", "is", null)
          .order("persona_key")
          .limit(batchSize);

        if (personaError || !personaRows?.length) {
          return Response.json(
            { ok: false, error: "no_active_synthetic_profiles" },
            { status: 404 },
          );
        }

        const personas = personaRows as SyntheticPersona[];
        const fixtureKey = `synthetic-sla-${randomUUID()}`;
        const startedAt = new Date();
        const estimatedFullTimeAt = new Date(startedAt.getTime() - delayMinutes * 60_000);
        const resultPersistedAt = new Date(startedAt);
        const fixture = {
          key: fixtureKey,
          competition: "PFIE Synthetic SLA QA",
          home: "Synthetic Home",
          away: "Synthetic Away",
          status: "finished",
          home_score: 2,
          away_score: 1,
        };

        const personaByPrediction = new Map<
          string,
          { persona_key: string; profile_id: string; selection: string }
        >();
        const pending: PendingPick[] = personas.map((persona) => {
          const predictionId = randomUUID();
          const selection = selectionForPersona(persona.persona_key);
          personaByPrediction.set(predictionId, {
            persona_key: persona.persona_key,
            profile_id: persona.profile_id,
            selection,
          });
          return {
            prediction_id: predictionId,
            market: "1X2",
            selection,
            line: null,
            odds: 2,
            status: "finished",
            home_score: fixture.home_score,
            away_score: fixture.away_score,
          };
        });

        const latencies: number[] = [];
        let settledAtIso: string | null = null;
        let processingLatencyMs = 0;
        const store: SettlementStore = {
          async pending() {
            return pending;
          },
          async apply(rows) {
            const settledAt = new Date();
            settledAtIso = settledAt.toISOString();
            const latencyMinutes = (settledAt.getTime() - estimatedFullTimeAt.getTime()) / 60_000;
            processingLatencyMs = settledAt.getTime() - startedAt.getTime();
            const sessions = rows.map((row) => {
              const persona = personaByPrediction.get(row.prediction_id);
              if (!persona) throw new Error("synthetic_persona_mapping_missing");
              const roundedLatency = Number(latencyMinutes.toFixed(2));
              latencies.push(roundedLatency);
              return {
                experiment_id: experiment.id,
                persona_key: persona.persona_key,
                session_type: "settlement_sla",
                started_at: startedAt.toISOString(),
                finished_at: settledAt.toISOString(),
                outcome: latencyMinutes <= 20 ? "passed" : "failed",
                page_paths: [],
                error_code: null,
                metadata: {
                  synthetic: true,
                  test_case: "pfie_settlement_sla",
                  learning_data_eligible: false,
                  real_user_analytics_eligible: false,
                  profile_id: persona.profile_id,
                  fixture_key: fixtureKey,
                  competition: fixture.competition,
                  home: fixture.home,
                  away: fixture.away,
                  home_score: fixture.home_score,
                  away_score: fixture.away_score,
                  market: row.result === "void" ? null : "1X2",
                  selection: persona.selection,
                  result: row.result,
                  units: row.units,
                  odds: 2,
                  estimated_full_time_at: estimatedFullTimeAt.toISOString(),
                  result_persisted_at: resultPersistedAt.toISOString(),
                  settled_at: settledAt.toISOString(),
                  estimated_full_time_to_settlement_minutes: roundedLatency,
                  within_15_minutes: latencyMinutes <= 15,
                  within_20_minutes: latencyMinutes <= 20,
                  processing_latency_ms: processingLatencyMs,
                  settlement_store: "isolated_synthetic",
                  production_prediction_ledger_touched: false,
                },
              };
            });

            const { error } = await db.from("synthetic_sessions").insert(sessions);
            if (error) throw error;
            return rows.length;
          },
        };

        try {
          const report = await runSettlement(store);

          return Response.json({
            ok: true,
            synthetic: true,
            executionMode: "isolated_synthetic_store",
            productionPredictionLedgerTouched: false,
            experimentSlug: slug,
            fixture,
            estimatedFullTimeAt: estimatedFullTimeAt.toISOString(),
            resultPersistedAt: resultPersistedAt.toISOString(),
            settledAt: settledAtIso,
            delayMinutes,
            batchSize: personas.length,
            ...report,
            latencyMinutes: {
              p50: percentile(latencies, 50),
              p95: percentile(latencies, 95),
              max: latencies.length ? Math.max(...latencies) : null,
              within15Minutes: latencies.filter((value) => value <= 15).length,
              within20Minutes: latencies.filter((value) => value <= 20).length,
            },
            processingLatencyMs,
          });
        } catch (error) {
          return Response.json(
            {
              ok: false,
              synthetic: true,
              error: error instanceof Error ? error.message : "synthetic_settlement_failed",
            },
            { status: 500 },
          );
        }
      },
    },
  },
});
