/**
 * Goal and full-time alert fan-out (service role, server only). Runs after each live-score poll. It reads
 * `live_scores` and writes only `live_score_alert_state` and the notification engine's own tables (through
 * enqueue_personalized_notification). It never reads or writes grading, PFIE tables or the pick log.
 *
 * Who gets an alert: members who opted in (preference + a granted `live_score_alerts` consent + push on), are
 * 18+ attested and not on a break, and have an ungraded pick on the fixture or follow one of its teams. At most
 * LIVE_ALERT_DAILY_CAP a day. A member in quiet hours is skipped (a late goal alert is stale), never queued.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { headT } from "@/lib/i18n/head";
import { emailLocale } from "@/lib/email/i18n";

import {
  capRemaining,
  alertCopyKeys,
  detectAlerts,
  sastDayStart,
  type LiveAlertEvent,
  type ScoreSnapshot,
} from "./alerts";

interface ScoreRow {
  fixture_id: string;
  home_score: number;
  away_score: number;
  state: string;
  minute: string | null;
}

export interface AlertReport {
  skipped?: "switch_off";
  events: number;
  notified: number;
}

async function admin(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

export async function runLiveAlerts(
  db?: SupabaseClient,
  now: Date = new Date(),
): Promise<AlertReport> {
  const client = db ?? (await admin());
  const { data: settings } = await client
    .from("live_score_settings")
    .select("enabled, alerts_enabled")
    .eq("id", true)
    .maybeSingle();
  if (!settings?.enabled || !settings.alerts_enabled)
    return { skipped: "switch_off", events: 0, notified: 0 };

  const fresh = new Date(now.getTime() - 5 * 60_000).toISOString();
  const { data: scores, error } = await client
    .from("live_scores")
    .select("fixture_id, home_score, away_score, state, minute")
    .gte("fetched_at", fresh);
  if (error) throw error;
  const rows = (scores ?? []) as ScoreRow[];
  if (!rows.length) return { events: 0, notified: 0 };

  const { data: fx, error: fixtureError } = await client
    .from("fixtures")
    .select("id, home, away, kickoff_at")
    .in(
      "id",
      rows.map((r) => r.fixture_id),
    );
  if (fixtureError) throw fixtureError;
  const fixtures = new Map(
    ((fx ?? []) as { id: string; home: string; away: string; kickoff_at: string }[]).map((f) => [
      f.id,
      f,
    ]),
  );

  const { data: stateRows } = await client
    .from("live_score_alert_state")
    .select("fixture_id, home_score, away_score, state")
    .in(
      "fixture_id",
      rows.map((r) => r.fixture_id),
    );
  const prev = new Map<string, ScoreSnapshot>(
    (
      (stateRows ?? []) as {
        fixture_id: string;
        home_score: number;
        away_score: number;
        state: string;
      }[]
    ).map((s) => [s.fixture_id, { home: s.home_score, away: s.away_score, state: s.state }]),
  );
  const events: LiveAlertEvent[] = rows.flatMap((r) =>
    detectAlerts(prev.get(r.fixture_id) ?? null, r, fixtures.get(r.fixture_id)?.kickoff_at, now),
  );
  // Record first, so a failure while notifying can never double-alert on the next poll.
  const saved = await client.from("live_score_alert_state").upsert(
    rows.map((r) => ({
      fixture_id: r.fixture_id,
      home_score: r.home_score,
      away_score: r.away_score,
      state: r.state,
      updated_at: now.toISOString(),
    })),
    { onConflict: "fixture_id" },
  );
  if (saved.error) throw saved.error;
  if (!events.length) return { events: 0, notified: 0 };

  const fixtureIds = [...new Set(events.map((e) => e.fixtureId))];

  const { data: optedIn } = await client
    .from("notification_preferences")
    .select("user_id")
    .eq("live_score_alerts", true)
    .eq("push_enabled", true)
    .limit(5000);
  const optedIds = ((optedIn ?? []) as { user_id: string }[]).map((r) => r.user_id);
  if (!optedIds.length) return { events: events.length, notified: 0 };

  // Latest consent per member, so a withdrawn consent stops alerts at once.
  const { data: consents } = await client
    .from("consent_records")
    .select("user_id, granted, seq")
    .eq("purpose", "live_score_alerts")
    .in("user_id", optedIds)
    .order("seq", { ascending: false });
  const consented = new Set<string>();
  const seen = new Set<string>();
  for (const c of (consents ?? []) as { user_id: string; granted: boolean }[]) {
    if (seen.has(c.user_id)) continue;
    seen.add(c.user_id);
    if (c.granted) consented.add(c.user_id);
  }
  const { data: profiles } = await client
    .from("profiles")
    .select("id, language, is_18_attested, is_banned, responsible_play_locked")
    .in("id", [...consented]);
  const members = new Map(
    (
      (profiles ?? []) as {
        id: string;
        language: string;
        is_18_attested: boolean;
        is_banned: boolean;
        responsible_play_locked: boolean | null;
      }[]
    )
      .filter((p) => p.is_18_attested && !p.is_banned && !p.responsible_play_locked)
      .map((p) => [p.id, p]),
  );
  if (!members.size) return { events: events.length, notified: 0 };
  const ids = [...members.keys()];

  const [{ data: picks }, { data: follows }, { data: sentToday }] = await Promise.all([
    client
      .from("predictions")
      .select("user_id, fixture_id")
      .in("fixture_id", fixtureIds)
      .in("user_id", ids)
      .is("result", null),
    client
      .from("team_follows")
      .select("user_id, team_name")
      .eq("sport", "soccer")
      .in("user_id", ids)
      .in(
        "team_name",
        [...fixtures.values()].flatMap((f) => [f.home, f.away]),
      ),
    client
      .from("personalized_notification_events")
      .select("user_id")
      .in("event_type", ["live_kickoff", "live_half_time", "live_goal", "live_full_time"])
      .in("user_id", ids)
      .gte("created_at", sastDayStart(now)),
  ]);
  const hasPick = new Set(
    ((picks ?? []) as { user_id: string; fixture_id: string }[]).map(
      (p) => `${p.user_id}:${p.fixture_id}`,
    ),
  );
  const followed = new Map<string, Set<string>>();
  for (const f of (follows ?? []) as { user_id: string; team_name: string }[])
    followed.set(f.user_id, (followed.get(f.user_id) ?? new Set()).add(f.team_name));
  const sent = new Map<string, number>();
  for (const s of (sentToday ?? []) as { user_id: string }[])
    sent.set(s.user_id, (sent.get(s.user_id) ?? 0) + 1);

  let notified = 0;
  const quietCache = new Map<string, boolean>();
  for (const e of events) {
    const f = fixtures.get(e.fixtureId);
    if (!f) continue;
    for (const [userId, profile] of members) {
      const interested =
        hasPick.has(`${userId}:${e.fixtureId}`) ||
        followed.get(userId)?.has(f.home) ||
        followed.get(userId)?.has(f.away);
      if (!interested || capRemaining(sent.get(userId) ?? 0) === 0) continue;
      // Quiet hours are checked once per member per run, not once per event.
      let quiet = quietCache.get(userId);
      if (quiet === undefined) {
        const { data: next } = await client.rpc("notification_next_delivery_at", {
          p_user_id: userId,
          p_requested_at: now.toISOString(),
        });
        quiet = Boolean(next && new Date(String(next)).getTime() > now.getTime() + 60_000);
        quietCache.set(userId, quiet);
      }
      if (quiet) continue; // quiet hours: skip, do not queue
      const t = headT(emailLocale(profile.language), "account");
      const values = {
        home: f.home,
        away: f.away,
        homeScore: e.home,
        awayScore: e.away,
        minute: e.minute ?? "",
        team: e.scorer === "home" ? f.home : e.scorer === "away" ? f.away : "",
      };
      const keys = alertCopyKeys(e);
      const { error: enqueueError } = await client.rpc("enqueue_personalized_notification", {
        p_user_id: userId,
        p_event_key: e.key,
        p_event_type: `live_${e.kind}`,
        p_category: "matchday",
        p_title: t(keys.title, values).slice(0, 140),
        p_message: t(keys.body, values).slice(0, 400),
        p_target_url: "/live-scores",
      });
      if (enqueueError) {
        console.error("live-alerts: enqueue failed", enqueueError.message);
        continue;
      }
      sent.set(userId, (sent.get(userId) ?? 0) + 1);
      notified++;
    }
  }
  console.info("live-alerts", JSON.stringify({ events: events.length, notified }));
  return { events: events.length, notified };
}
