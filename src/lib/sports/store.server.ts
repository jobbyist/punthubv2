import { supabaseAdmin } from "@/integrations/supabase/client.server";

import type { FixtureStore } from "./sync.server";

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
    async openSince(since, now, priority = false) {
      if (priority) {
        const { data, error } = await supabaseAdmin.rpc("pending_settlement_result_fixtures");
        if (error) throw error;
        // The database function covers 24 hours. Picks still open after that (up to 7 days) stay on the list.
        const { data: older, error: olderError } = await supabaseAdmin
          .from("fixtures")
          .select("provider, provider_ref, competition, home, away, kickoff_at, predictions!inner(id)")
          .in("status", ["scheduled", "live"])
          .gte("kickoff_at", new Date(now.getTime() - 7 * 86_400_000).toISOString())
          .lt("kickoff_at", new Date(now.getTime() - 86_400_000).toISOString())
          .limit(100);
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
