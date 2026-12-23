/**
 * PuntPicks server-only helpers shared by the request path and the background worker: the algorithmic read,
 * the shared research cache and one fresh Parallel Task (core) run per fixture, claimed against the
 * `parallel-picks` budget family first. Parallel only ever receives fixture, team and competition data.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { matchModel } from "@/lib/match/model";
import { quotedList } from "@/lib/match/form";
import {
  PUNTPICKS_RESEARCH_SCHEMA,
  PUNTPICKS_RESEARCH_TTL_MS,
  parseResearch,
  researchInput,
  sourceDomainCount,
  type ResearchSignal,
} from "@/lib/puntpicks";

export const PROVIDER = "parallel-task:core:picks";

export async function admin(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

/** South African calendar day start, as an ISO instant. */
export function sastDayStart(now = new Date()): string {
  const day = new Date(now.getTime() + 2 * 3_600_000).toISOString().slice(0, 10);
  return new Date(`${day}T00:00:00+02:00`).toISOString();
}

export async function modelFor(
  db: SupabaseClient,
  f: { home: string; away: string; kickoffAt: string },
) {
  const { quotedList } = await import("@/lib/match/form");
  const { matchModel } = await import("@/lib/match/model");
  const list = quotedList([f.home, f.away]);
  const { data } = await db
    .from("completed_matches")
    .select("id, competition, home, away, kickoff_at, home_score, away_score")
    .or(`home.in.(${list}),away.in.(${list})`)
    .order("kickoff_at", { ascending: false })
    .limit(60);
  return matchModel((data ?? []) as Parameters<typeof matchModel>[0], f.home, f.away, f.kickoffAt);
}

export async function cachedResearch(
  db: SupabaseClient,
  fixtureId: string,
  kickoffAt: string,
  now: Date,
): Promise<ResearchSignal | null> {
  const { data } = await db
    .from("puntpicks_research")
    .select("lean, strength, summary, sources, researched_at")
    .eq("fixture_id", fixtureId)
    .maybeSingle();
  if (!data) return null;
  const fresh =
    now.getTime() - Date.parse(String(data.researched_at)) < PUNTPICKS_RESEARCH_TTL_MS &&
    now.getTime() < Date.parse(kickoffAt);
  if (!fresh) return null;
  return parseResearch(
    { lean: data.lean, strength: data.strength, summary: data.summary },
    (data.sources ?? []) as ResearchSignal["sources"],
  );
}

/** One fresh Task (core) run for a fixture, claimed against the parallel-picks family first. Null when unavailable. */
export async function freshResearch(
  db: SupabaseClient,
  f: { id: string; home: string; away: string; competition: string; kickoffAt: string },
  dailyDeepCap: number,
  now: Date,
  state: { used: number; claim: Awaited<ReturnType<typeof makeClaim>> | null },
): Promise<ResearchSignal | null> {
  const key = process.env["PARALLEL_API_KEY"]?.trim();
  if (!key) return null;
  if (state.used >= dailyDeepCap) return null;
  // Take the slot before any await, so parallel fixtures in one run cannot all pass the check together.
  state.used += 1;
  state.claim ??= await makeClaim();
  // The daily and monthly caps and the family ceiling are enforced atomically in the database by the claim
  // (api_quota_limits + api_budget_claim_context); state.used is only an early, per-request stop.
  const granted = await state.claim(PROVIDER);
  if (!granted.granted) {
    state.used -= 1;
    return null;
  }
  try {
    const { createParallelTask } = await import("@/lib/parallel/task");
    const result = await createParallelTask(key).run<Record<string, unknown>>({
      input: researchInput({
        home: f.home,
        away: f.away,
        competition: f.competition,
        kickoff_at: f.kickoffAt,
      }),
      processor: "core",
      outputSchema: PUNTPICKS_RESEARCH_SCHEMA as unknown as Record<string, unknown>,
      waitSeconds: 120,
      metadata: { feature: "puntpicks" },
    });
    const sources: ResearchSignal["sources"] = [];
    const seen = new Set<string>();
    for (const b of result.basis)
      for (const c of b.citations) {
        if (!c.url || seen.has(c.url)) continue;
        seen.add(c.url);
        let domain = "";
        try {
          domain = new URL(c.url).hostname.replace(/^www\./, "");
        } catch {
          continue;
        }
        sources.push({ title: c.title ?? domain, url: c.url, domain });
      }
    const signal = parseResearch(result.content, sources);
    await state.claim.recordResult(granted.attemptId, "succeeded");
    // Only research with a summary and two or more source domains is kept and shared.
    if (!signal.summary || sourceDomainCount(signal.sources) < 2) return null;
    await db.from("puntpicks_research").upsert(
      {
        fixture_id: f.id,
        lean: signal.lean,
        strength: signal.strength,
        summary: signal.summary,
        sources: signal.sources,
        model: "parallel-task-core",
        researched_at: now.toISOString(),
      },
      { onConflict: "fixture_id" },
    );
    return signal;
  } catch (error) {
    console.error("PuntPicks research failed", error);
    await state.claim.recordResult(granted.attemptId, "failed", "provider_error");
    return null;
  }
}

export async function makeClaim() {
  const { createQuotaClaim } = await import("@/lib/quota.server");
  return createQuotaClaim("puntpicks:deep");
}
