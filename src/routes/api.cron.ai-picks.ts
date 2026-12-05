import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Labelled AI participants' match picks. Scheduled twice a day (pg_cron `ai-picks`). One research call per
 * fixture is shared by the personas that pick it, needs two or more source domains, and claims the quota and
 * the synthetic test budget first. The database enforces the switch (ai_picks_enabled) and the daily cap.
 */
export const Route = createFileRoute("/api/cron/ai-picks")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as SupabaseClient;
        const { data: setting } = await db
          .from("app_settings")
          .select("value")
          .eq("key", "ai_picks_enabled")
          .maybeSingle();
        if (setting?.value !== "true") {
          return Response.json({ ok: true, skipped: true, reason: "ai_picks_disabled" });
        }
        const key = process.env["PARALLEL_API_KEY"]?.trim();
        if (!key)
          return Response.json({ ok: false, error: "parallel_not_configured" }, { status: 503 });

        const {
          AI_CORE_PERSONAS,
          AI_FIXTURES_PER_RUN,
          AI_PICK_MARKETS,
          personasFor,
          usableChoices,
        } = await import("@/lib/ai-picks");
        const now = Date.now();
        const iso = (ms: number) => new Date(ms).toISOString();
        const [personas, fixtures, experiment] = await Promise.all([
          db
            .from("synthetic_personas")
            .select("persona_key,profile_id")
            .eq("active", true)
            .not("profile_id", "is", null)
            .order("persona_key")
            .limit(AI_CORE_PERSONAS),
          db
            .from("fixtures")
            .select("id,competition,home,away,kickoff_at")
            .eq("sport", "soccer")
            .eq("status", "scheduled")
            .gte("kickoff_at", iso(now + 3 * 3_600_000))
            .lt("kickoff_at", iso(now + 48 * 3_600_000))
            .order("kickoff_at")
            .limit(30),
          db
            .from("synthetic_experiments")
            .select("id,status,starts_at,ends_at")
            .eq("slug", "puntr-30-day-synthetic-2026-11-27")
            .maybeSingle(),
        ]);
        if (personas.error || fixtures.error || experiment.error) {
          return Response.json({ ok: false, error: "could_not_load" }, { status: 500 });
        }
        const core = personas.data ?? [];
        if (core.length === 0) {
          return Response.json({ ok: true, skipped: true, reason: "ai_members_not_provisioned" });
        }
        const ids = (fixtures.data ?? []).map((f) => String(f["id"]));
        const taken = await db
          .from("predictions")
          .select("fixture_id")
          .in("fixture_id", ids)
          .in(
            "user_id",
            core.map((p) => String(p["profile_id"])),
          );
        if (taken.error)
          return Response.json({ ok: false, error: "could_not_load" }, { status: 500 });
        const done = new Set((taken.data ?? []).map((r) => String(r["fixture_id"])));
        const todo = (fixtures.data ?? [])
          .filter((f) => !done.has(String(f["id"])))
          .slice(0, AI_FIXTURES_PER_RUN);

        const exp = experiment.data;
        const budgeted = Boolean(
          exp &&
          exp.status === "active" &&
          now >= Date.parse(exp.starts_at) &&
          now <= Date.parse(exp.ends_at),
        );
        const { createQuotaClaim } = await import("@/lib/quota.server");
        const { createParallelDecisions } = await import("@/lib/parallel/decisions");
        const claim = await createQuotaClaim("ai-community:picks");
        const decisions = createParallelDecisions(key);
        let researched = 0;
        let published = 0;
        let slot = done.size;
        for (const fixture of todo) {
          const requestKey = `ai-picks:${String(fixture["id"])}`;
          if (budgeted && exp) {
            const { data: reserved, error } = await db.rpc("reserve_synthetic_budget", {
              p_experiment_id: exp.id,
              p_request_key: requestKey,
              p_provider: "parallel-decisions",
              p_operation: "ai_match_pick_research",
              p_estimated_usd: 0.01,
            });
            if (error || reserved !== true) continue;
          }
          const settle = async (usd: number | null, failed: boolean) => {
            if (!budgeted) return;
            await db.rpc("settle_synthetic_budget", {
              p_request_key: requestKey,
              p_settled_usd: usd,
              p_provider_request_id: null,
              p_failed: failed,
            });
          };
          if (!(await claim("parallel")).granted) {
            await settle(0, true);
            break;
          }
          let result: Record<string, unknown>;
          try {
            result = await decisions.decide({
              mode: "fast",
              state: {
                fixture: {
                  competition: fixture["competition"],
                  home: fixture["home"],
                  away: fixture["away"],
                  kickoff_utc: fixture["kickoff_at"],
                },
                rule: "Pre-match only. Use at least two independent current source domains. Never advise on stakes or wagering.",
              },
              questions: Object.fromEntries(
                Object.entries(AI_PICK_MARKETS).map(([market, options]) => [
                  market,
                  {
                    type: "choice" as const,
                    instructions: `Evaluate the pre-match ${market} forecast for ${String(fixture["home"])} vs ${String(fixture["away"])}. Use current, independent sources. Do not invent facts. Choose no_pick if evidence is weak, stale or contradictory. This is a free prediction game, not betting advice.`,
                    criteria: { ...options, no_pick: "Evidence is insufficient or contradictory." },
                  },
                ]),
              ),
            });
            await settle(null, false);
          } catch (error) {
            await settle(null, true);
            console.error(
              "ai pick research failed",
              error instanceof Error ? error.message : error,
            );
            continue;
          }
          researched += 1;
          const takers = personasFor(core, slot);
          slot += 1;
          for (const [i, choice] of usableChoices(result).entries()) {
            const persona = takers[i];
            if (!persona) continue;
            const { data, error } = await db.rpc("publish_ai_pick", {
              p_persona_key: persona["persona_key"],
              p_fixture_id: fixture["id"],
              p_market: choice.market,
              p_selection: choice.selection,
              p_probability: choice.probability,
            });
            if (error) console.error("ai pick not published", error.message);
            else if (data) published += 1;
          }
        }
        return Response.json({ ok: true, researched, published });
      },
    },
  },
});
