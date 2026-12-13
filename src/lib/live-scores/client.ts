/**
 * Browser side of live scores: one shared store per page (a single Realtime channel, with short polling as the
 * fallback), so every card, pill and strip reads the same rows. Display only. Reads `live_scores` (public RLS,
 * visible only while the kill switch is on) and never anything about picks.
 */
import { useEffect, useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";

import type { LiveScoreRow } from "./core";

interface Snapshot {
  rows: ReadonlyMap<string, LiveScoreRow>;
  /** Null until the first load; false when the kill switch is off. */
  enabled: boolean | null;
}

const POLL_MS = 30_000;
const COLUMNS = "fixture_id, home_score, away_score, state, minute, source, fetched_at";

let snapshot: Snapshot = { rows: new Map(), enabled: null };
const listeners = new Set<() => void>();
let channel: ReturnType<typeof supabase.channel> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let subscribed = false;

const emit = () => listeners.forEach((l) => l());

async function load() {
  try {
    const since = new Date(Date.now() - 6 * 3_600_000).toISOString();
    const [{ data: s }, { data: rows }] = await Promise.all([
      supabase
        .from("live_score_settings" as never)
        .select("enabled")
        .eq("id", true)
        .maybeSingle(),
      supabase
        .from("live_scores" as never)
        .select(COLUMNS)
        .gte("fetched_at", since),
    ]);
    const enabled = (s as { enabled?: boolean } | null)?.enabled === true;
    snapshot = {
      enabled,
      rows: new Map(
        enabled ? ((rows ?? []) as unknown as LiveScoreRow[]).map((r) => [r.fixture_id, r]) : [],
      ),
    };
    emit();
  } catch {
    // Keep what is on screen; the next poll tries again. A stale row hides itself by age.
  }
}

function start() {
  if (typeof window === "undefined" || channel) return;
  void load();
  channel = supabase
    .channel("live-scores")
    .on(
      "postgres_changes" as never,
      { event: "*", schema: "public", table: "live_scores" } as never,
      (payload: { eventType: string; new: LiveScoreRow; old: { fixture_id?: string } }) => {
        const rows = new Map(snapshot.rows);
        if (payload.eventType === "DELETE") {
          if (payload.old?.fixture_id) rows.delete(payload.old.fixture_id);
        } else if (payload.new?.fixture_id) rows.set(payload.new.fixture_id, payload.new);
        snapshot = { ...snapshot, rows };
        emit();
      },
    )
    .subscribe((status: string) => {
      subscribed = status === "SUBSCRIBED";
    });
  // Short polling: always checks the switch, and fills the gap whenever Realtime is not connected.
  timer = setInterval(() => {
    if (document.visibilityState === "hidden") return;
    if (!subscribed || snapshot.enabled !== true) void load();
  }, POLL_MS);
}

function stop() {
  if (channel) void supabase.removeChannel(channel);
  channel = null;
  if (timer) clearInterval(timer);
  timer = null;
  subscribed = false;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

const EMPTY: Snapshot = { rows: new Map(), enabled: null };

export function useLiveScores(): Snapshot {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => EMPTY,
  );
}

/** The live row for one fixture, or null. */
export function useLiveScore(fixtureId: string | undefined): LiveScoreRow | null {
  const { rows } = useLiveScores();
  return (fixtureId && rows.get(fixtureId)) || null;
}

/** For a page that wants a refresh when it mounts (the live page). */
export function useLiveScoresRefresh() {
  useEffect(() => {
    void load();
  }, []);
}
