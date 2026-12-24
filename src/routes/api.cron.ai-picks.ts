import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Labelled AI participants' match picks. pg_cron `ai-picks` calls this hourly from 06:20 to 22:20 SAST; only the
 * `ai_pick_runs_per_day` run hours (2 to 8, Admin > System) do work, each aiming at its share of what is left of
 * `ai_pick_daily_cap`. One research call per fixture is shared by the personas that pick it, needs two or more
 * source domains, and claims the quota and the synthetic test budget first. The database enforces the switch
 * (ai_picks_enabled), pre-kick-off only and the daily cap. Picks are logged to ai_community_activity.
 */
import { MIN_PUBLIC_SPLIT_PICKS } from "@/lib/psl/community-split";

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
          chooseTakers,
          picksThisRun,
          takersPerFixture,
          matchResultPicks,
          usableChoices,
        } = await import("@/lib/ai-picks");
        const now = Date.now();
        const iso = (ms: number) => new Date(ms).toISOString();
        const sast = new Date(now + 2 * 3_600_000);
        const hourSast = sast.getUTCHours();
        const today = sast.toISOString().slice(0, 10);
        const dayStart = new Date(`${today}T00:00:00+02:00`).toISOString();
        const { data: settingRows } = await db
          .from("app_settings")
          .select("key,value")
          .in("key", ["ai_pick_daily_cap", "ai_pick_runs_per_day"]);
        const settingMap = new Map(
          (settingRows ?? []).map((r) => [String(r.key), String(r.value)]),
        );
        const cap = Number(settingMap.get("ai_pick_daily_cap") ?? 100) || 0;
        const runs = Number(settingMap.get("ai_pick_runs_per_day") ?? 8) || 8;

        const [personas, fixtures, experiment, aiProfiles] = await Promise.all([
          db
            .from("synthetic_personas")
            .select("persona_key,profile_id,persona")
            .eq("active", true)
            .not("profile_id", "is", null)
            .order("persona_key")
            .limit(AI_CORE_PERSONAS),
          db
            .from("fixtures")
            .select("id,competition,home,away,kickoff_at")
            .eq("sport", "soccer")
            .eq("status", "scheduled")
            .gte("kickoff_at", iso(now + 2 * 3_600_000))
            .lt("kickoff_at", iso(now + 48 * 3_600_000))
            .order("kickoff_at")
            .limit(40),
          db
            .from("synthetic_experiments")
            .select("id,status,starts_at,ends_at")
            .eq("slug", "puntr-30-day-synthetic-2026-11-27")
            .maybeSingle(),
          db.from("profiles").select("id").eq("is_ai_participant", true),
        ]);
        if (personas.error || fixtures.error || experiment.error || aiProfiles.error) {
          return Response.json({ ok: false, error: "could_not_load" }, { status: 500 });
        }
        const core = (personas.data ?? []).map((p) => {
          const persona = (p["persona"] ?? {}) as Record<string, unknown>;
          return {
            key: String(p["persona_key"]),
            profileId: String(p["profile_id"]),
            competitions: Array.isArray(persona["competitions"])
              ? persona["competitions"].filter((v): v is string => typeof v === "string")
              : [],
          };
        });
        if (core.length === 0) {
          return Response.json({ ok: true, skipped: true, reason: "ai_members_not_provisioned" });
        }
        const aiIds = (aiProfiles.data ?? []).map((r) => String(r["id"]));
        const doneToday = await db
          .from("predictions")
          .select("id", { count: "exact", head: true })
          .in("user_id", aiIds)
          .gte("created_at", dayStart);
        if (doneToday.error)
          return Response.json({ ok: false, error: "could_not_load" }, { status: 500 });
        const target = picksThisRun(cap, doneToday.count ?? 0, hourSast, runs);
        if (target <= 0) {
          return Response.json({
            ok: true,
            skipped: true,
            reason: "not_a_run_hour_or_cap_reached",
            hourSast,
          });
        }

        const ids = (fixtures.data ?? []).map((f) => String(f["id"]));
        const taken = ids.length
          ? await db
              .from("predictions")
              .select("fixture_id,user_id,market")
              .in("fixture_id", ids)
              .in("user_id", aiIds)
          : { data: [] as { fixture_id: string; user_id: string; market: string }[], error: null };
        if (taken.error)
          return Response.json({ ok: false, error: "could_not_load" }, { status: 500 });
        const keyByProfile = new Map(core.map((p) => [p.profileId, p.key]));
        const pickedBy = new Map<string, Set<string>>();
        const resultPicks = new Map<string, number>();
        for (const row of taken.data ?? []) {
          if (row["market"] === "1X2") {
            const id = String(row["fixture_id"]);
            resultPicks.set(id, (resultPicks.get(id) ?? 0) + 1);
          }
          const set = pickedBy.get(String(row["fixture_id"])) ?? new Set<string>();
          const key = keyByProfile.get(String(row["user_id"]));
          if (key) set.add(key);
          pickedBy.set(String(row["fixture_id"]), set);
        }
        // Fixtures with the fewest AI picks first, so activity spreads across matches.
        const candidates = (fixtures.data ?? [])
          .filter((f) => (pickedBy.get(String(f["id"]))?.size ?? 0) < core.length)
          .sort(
            (a, b) =>
              (pickedBy.get(String(a["id"]))?.size ?? 0) -
              (pickedBy.get(String(b["id"]))?.size ?? 0),
          );
        const takers = takersPerFixture(target, Math.min(candidates.length, AI_FIXTURES_PER_RUN));
        const todo = candidates.slice(
          0,
          Math.min(AI_FIXTURES_PER_RUN, Math.ceil(target / Math.max(1, takers))),
        );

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
        let slot = hourSast;
        for (const fixture of todo) {
          if (published >= target) break;
          const requestKey = `ai-picks:${String(fixture["id"])}:${today}:${hourSast}`;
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
          const wanted = Math.min(takers, target - published);
          // Match result picks come first until the community split has enough of them, then the other markets.
          const forSplit = matchResultPicks(
            result,
            Math.min(
              wanted,
              Math.max(0, MIN_PUBLIC_SPLIT_PICKS - (resultPicks.get(String(fixture["id"])) ?? 0)),
            ),
          );
          const usable = usableChoices(result);
          const choices = [
            ...forSplit,
            ...(usable.length
              ? Array.from(
                  { length: wanted - forSplit.length },
                  (_, i) => usable[i % usable.length]!,
                )
              : []),
          ];
          if (choices.length === 0) continue;
          const pickers = chooseTakers(
            core,
            String(fixture["competition"]),
            pickedBy.get(String(fixture["id"])) ?? new Set<string>(),
            choices.length,
            slot,
          );
          slot += 1;
          for (const [i, persona] of pickers.entries()) {
            const choice = choices[i];
            if (!choice) continue;
            const { data, error } = await db.rpc("publish_ai_pick", {
              p_persona_key: persona.key,
              p_fixture_id: fixture["id"],
              p_market: choice.market,
              p_selection: choice.selection,
              p_probability: choice.probability,
            });
            if (error) console.error("ai pick not published", error.message);
            else if (data) {
              published += 1;
              await db.from("ai_community_activity").insert({
                persona_key: persona.key,
                activity_date: today,
                activity_type: "pick",
                detail: { prediction_id: data, fixture_id: fixture["id"], market: choice.market },
              });
            }
          }
        }
        return Response.json({ ok: true, hourSast, target, researched, published });
      },
    },
  },
});
