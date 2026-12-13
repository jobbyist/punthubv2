/** Supabase-backed store for the live-score poller (service role, server only). Touches only the live_score tables and reads fixtures. */
import type { SupabaseClient } from "@supabase/supabase-js";

import { clearResolvedAlerts, raiseAdminAlert } from "@/lib/admin-alerts.server";

import type { LiveScoreRow, LiveSource, WindowFixture } from "./core";
import type { FeedHealth, LiveStore } from "./poller";

export const LIVE_STALE_ALERT_KIND = "live_scores_stale";

async function db(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

export function createLiveStore(): LiveStore {
  return {
    async settings() {
      const { data, error } = await (
        await db()
      )
        .from("live_score_settings")
        .select("enabled, apisports_display_enabled")
        .eq("id", true)
        .maybeSingle();
      if (error) throw error;
      const row = data as { enabled?: boolean; apisports_display_enabled?: boolean } | null;
      return {
        enabled: row?.enabled === true,
        apisportsDisplay: row?.apisports_display_enabled === true,
      };
    },
    async windowFixtures(from, to) {
      const { data, error } = await (
        await db()
      )
        .from("fixtures")
        .select("id, competition, home, away, kickoff_at, status")
        .eq("sport", "soccer")
        .gte("kickoff_at", from.toISOString())
        .lte("kickoff_at", to.toISOString())
        .not("status", "in", "(finished,postponed,abandoned,cancelled)");
      if (error) throw error;
      return (data ?? []) as WindowFixture[];
    },
    async upsertScores(rows: LiveScoreRow[]) {
      const { error } = await (await db()).from("live_scores").upsert(
        rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })),
        { onConflict: "fixture_id" },
      );
      if (error) throw error;
    },
    async deleteOlderThan(cutoff) {
      await (await db()).from("live_scores").delete().lt("fetched_at", cutoff.toISOString());
    },
    async health(source: LiveSource): Promise<FeedHealth> {
      const { data } = await (
        await db()
      )
        .from("live_score_feed_health")
        .select("last_attempt_at, last_ok_at")
        .eq("source", source)
        .maybeSingle();
      return (data as FeedHealth | null) ?? { last_attempt_at: null, last_ok_at: null };
    },
    async recordHealth(source, h) {
      const client = await db();
      const { data: prior } = await client
        .from("live_score_feed_health")
        .select("calls_today, calls_date, calls_total")
        .eq("source", source)
        .maybeSingle();
      const p = (prior as {
        calls_today: number;
        calls_date: string | null;
        calls_total: number;
      } | null) ?? {
        calls_today: 0,
        calls_date: null,
        calls_total: 0,
      };
      const today = h.now.toISOString().slice(0, 10);
      const { error } = await client.from("live_score_feed_health").upsert(
        {
          source,
          last_attempt_at: h.now.toISOString(),
          ...(h.ok ? { last_ok_at: h.now.toISOString() } : {}),
          last_error: h.error,
          last_polled_fixtures: h.polledFixtures,
          last_calls: h.calls,
          calls_today: (p.calls_date === today ? p.calls_today : 0) + h.calls,
          calls_date: today,
          calls_total: Number(p.calls_total ?? 0) + h.calls,
          updated_at: h.now.toISOString(),
        },
        { onConflict: "source" },
      );
      if (error) throw error;
    },
  };
}

/** Raises the admin alert while the feed is stale during live fixtures; clears it when it recovers or nothing is in play. */
export async function liveStaleAlert(
  stale: Partial<Record<LiveSource, boolean>>,
  detail: { fixturesInPlay: number },
): Promise<void> {
  const open: string[] = [];
  if (stale.espn) {
    open.push("live-scores-stale:espn");
    await raiseAdminAlert({
      kind: LIVE_STALE_ALERT_KIND,
      key: "live-scores-stale:espn",
      title: "Live scores are stale",
      body: `The ESPN feed has not answered for more than 5 minutes while ${detail.fixturesInPlay} fixture${detail.fixturesInPlay === 1 ? " is" : "s are"} in play. Old scores are hidden from members ("no live score"). Check Admin > System > Live scores; switch live scores off there if the feed stays down. Picks are unaffected.`,
      severity: "warning",
      tab: "system",
    });
  }
  await clearResolvedAlerts(LIVE_STALE_ALERT_KIND, open);
}
