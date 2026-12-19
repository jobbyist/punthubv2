/**
 * League logo job: mirrors each covered competition's logo (SofaScore's copy of the organiser's logo, ids found with
 * Parallel Search) to `media/leagues/...` and records it in `league_logos`. A competition with no known id is looked
 * up with Parallel Search restricted to sofascore.com, within the shared Parallel quota.
 * `/api/cron/league-logos`: weekly, and `?force=1` refreshes logos that are already stored.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { db, mirror } from "@/lib/badges/resolve.server";
import {
  leagueLogoPath,
  pickTournament,
  SOFASCORE_TOURNAMENTS,
  tournamentImageUrls,
  type TournamentRef,
} from "@/lib/badges/league-logos";
import { coveredSoccerCompetitions, soccerCoverage } from "@/lib/sports/coverage";
import type { CompetitionKey } from "@/lib/sports/competitions";

interface Outcome {
  key: string;
  status: "stored" | "kept" | "failed" | "quota";
  error?: string;
}

/** Looks a competition up on SofaScore with Parallel Search. "quota" when the shared Parallel quota is spent. */
async function discover(name: string): Promise<TournamentRef | "quota" | null> {
  const apiKey = process.env["PARALLEL_API_KEY"];
  if (!apiKey) return "quota";
  const { createQuotaClaim } = await import("@/lib/quota.server");
  if (!(await (await createQuotaClaim("league-logos:discover"))("parallel")).granted)
    return "quota";
  const { createParallelSearch } = await import("@/lib/content/providers.server");
  const hits = await createParallelSearch(apiKey).search({
    objective: `Find the SofaScore tournament page for the football competition "${name}".`,
    queries: [
      `site:sofascore.com ${name} football tournament`,
      `sofascore ${name} standings fixtures`,
    ],
    maxResults: 10,
    includeDomains: ["sofascore.com"],
  });
  return pickTournament(hits, name);
}

async function storeOne(
  client: SupabaseClient,
  key: CompetitionKey,
  name: string,
  force: boolean,
  existing: Set<string>,
): Promise<Outcome> {
  if (!force && existing.has(key)) return { key, status: "kept" };
  const ref = SOFASCORE_TOURNAMENTS[key] ?? (await discover(name).catch(() => null));
  if (ref === "quota") return { key, status: "quota" };
  if (!ref) return { key, status: "failed", error: "no SofaScore tournament found" };
  let lastError = "no image";
  for (const image of tournamentImageUrls(ref.id)) {
    try {
      const logoUrl = await mirror(client, image, leagueLogoPath(key), "sofascore");
      const { error } = await client.from("league_logos").upsert(
        {
          competition_key: key,
          competition_name: name,
          logo_url: logoUrl,
          source_page: ref.page.slice(0, 500),
          source_image: image.slice(0, 500),
          method: SOFASCORE_TOURNAMENTS[key] ? "sofascore_known" : "parallel_sofascore",
          checked_at: new Date().toISOString(),
        },
        { onConflict: "competition_key" },
      );
      if (error) throw new Error(error.message);
      return { key, status: "stored" };
    } catch (error) {
      lastError = error instanceof Error ? error.message : "error";
    }
  }
  return { key, status: "failed", error: lastError.slice(0, 200) };
}

/** Stores logos for every covered competition (and the planned ones, so they are ready when they open). */
export async function runLeagueLogoJob(force = false, only?: string[]) {
  const client = await db();
  const { data } = await client.from("league_logos").select("competition_key");
  const existing = new Set(
    ((data ?? []) as { competition_key: string }[]).map((r) => r.competition_key),
  );
  const covered = new Set(coveredSoccerCompetitions().map((c) => c.key));
  const all = soccerCoverage().filter((c) => !only || only.includes(c.key));
  const outcomes: Outcome[] = [];
  for (let i = 0; i < all.length; i += 4) {
    const batch = await Promise.all(
      all.slice(i, i + 4).map((c) => storeOne(client, c.key, c.name, force, existing)),
    );
    outcomes.push(...batch);
    // Same rule as the team badge job: stop after the first batch that finds the Parallel quota spent.
    if (batch.some((o) => o.status === "quota")) break;
  }
  return {
    covered: covered.size,
    stored: outcomes.filter((o) => o.status === "stored").length,
    kept: outcomes.filter((o) => o.status === "kept").length,
    failed: outcomes.filter((o) => o.status === "failed"),
    quota: outcomes.some((o) => o.status === "quota"),
  };
}
