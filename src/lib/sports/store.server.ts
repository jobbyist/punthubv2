import { supabaseAdmin } from "@/integrations/supabase/client.server";

import type { FixtureStore } from "./sync.server";

/** Unsettled picks keep their fixture on the priority list this long after kick-off. */
export const OPEN_PICKS_LOOKBACK_DAYS = 30;

/** Fixtures between one and 30 days old with no final status and at least one pick. */
function olderOpenPicks(now: Date) {
  return supabaseAdmin
    .from("fixtures")
    .select("provider, provider_ref, competition, home, away, kickoff_at, predictions!inner(id)")
    .in("status", ["scheduled", "live"])
    .gte(
      "kickoff_at",
      new Date(now.getTime() - OPEN_PICKS_LOOKBACK_DAYS * 86_400_000).toISOString(),
    )
    .lt("kickoff_at", new Date(now.getTime() - 86_400_000).toISOString())
    .limit(100);
}

/** Fixture store backed by the service-role client. Server only. */
export function createFixtureStore(): FixtureStore {
  return {
    async finishedRefs(provider, refs) {
      if (refs.length === 0) return new Set();
      const { data, error } = await supabaseAdmin
        .from("fixtures")
        .select("provider_ref")
        .eq("provider", provider)
        .eq("status", "finished")
        .in("provider_ref", refs);
      if (error) throw error;
      return new Set((data ?? []).map((r) => r.provider_ref));
    },
    async upsert(rows) {
      const { error } = await supabaseAdmin.from("fixtures").upsert(
        rows.map((r) => ({
          provider: r.provider,
          provider_ref: r.providerRef,
          sport: r.sport,
          competition: r.competition,
          home: r.home,
          away: r.away,
          kickoff_at: r.kickoffAt,
          status: r.status,
          home_score: r.homeScore,
          away_score: r.awayScore,
        })),
        { onConflict: "provider,provider_ref" },
      );
      if (error) throw error;
    },
    async openSince(since, now, priority = false, withOlder = true) {
      if (priority) {
        const { data, error } = await supabaseAdmin.rpc("pending_settlement_result_fixtures");
        if (error) throw error;
        // The database function covers 24 hours. Picks still open after that stay on the list for 30 days (the
        // results lookback): at 7 days a match whose result came late (Banyana v Uzbekistan, 5 Dec) fell off it
        // with picks still waiting.
        const { data: older, error: olderError } = withOlder
          ? await olderOpenPicks(now)
          : { data: [], error: null };
        if (olderError) console.error("older open picks lookup failed", olderError.message);
        return [...(data ?? []), ...(older ?? [])].map((r) => ({
          provider: r.provider,
          providerRef: r.provider_ref,
          competition: r.competition,
          home: r.home,
          away: r.away,
          kickoffAt: r.kickoff_at,
        }));
      }
      const { data, error } = await supabaseAdmin
        .from("fixtures")
        .select("provider, provider_ref, competition, home, away, kickoff_at")
        .in("status", ["scheduled", "live"])
        .gte("kickoff_at", since.toISOString())
        .lte("kickoff_at", now.toISOString());
      if (error) throw error;
      return (data ?? []).map((r) => ({
        provider: r.provider,
        providerRef: r.provider_ref,
        competition: r.competition,
        home: r.home,
        away: r.away,
        kickoffAt: r.kickoff_at,
      }));
    },
  };
}
