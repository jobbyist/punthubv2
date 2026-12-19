/**
 * Public reads for a league page and the PSL hub. Everything here is readable without signing in: fixtures, the
 * public PSL season league and its table (usernames and counts only, like the public leaderboards) and the weekly
 * PSL points board.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { fetchScoreBoard, type ScoreRow } from "@/lib/scoreboard";
import { PSL_NAME } from "@/lib/competitions/directory";

const db = supabase as unknown as SupabaseClient;

export interface LeagueFixture {
  id: string;
  home: string;
  away: string;
  kickoff_at: string;
  status: string;
}

export interface PublicLeague {
  name: string;
  invite_code: string;
  members: number;
  starts_at: string;
  ends_at: string | null;
}

export interface PublicLeagueRow {
  rank: number;
  username: string;
  avatar_url: string | null;
  picks_settled: number;
  correct: number;
  points: number;
  accuracy: number;
}

const n = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0)) || 0;

/** Upcoming and live fixtures in one competition, soonest first. */
export async function fetchCompetitionFixtures(
  competition: string,
  days = 14,
  now = new Date(),
): Promise<LeagueFixture[]> {
  const to = new Date(now.getTime() + days * 86_400_000).toISOString();
  const from = new Date(now.getTime() - 3 * 3600_000).toISOString();
  const { data, error } = await db
    .from("fixtures")
    .select("id, home, away, kickoff_at, status")
    .eq("competition", competition)
    .in("status", ["scheduled", "live"])
    .gte("kickoff_at", from)
    .lte("kickoff_at", to)
    .order("kickoff_at", { ascending: true })
    .limit(60);
  if (error) throw error;
  return (data ?? []) as LeagueFixture[];
}

/** A public league (key from `leagues.public_key`), or null when it does not exist or is archived. */
export async function fetchPublicLeague(key: string): Promise<PublicLeague | null> {
  const { data, error } = await db.rpc("public_league", { p_key: key });
  if (error) throw error;
  const row = ((data ?? []) as Record<string, unknown>[])[0];
  if (!row) return null;
  return {
    name: String(row["name"] ?? ""),
    invite_code: String(row["invite_code"] ?? ""),
    members: n(row["members"]),
    starts_at: String(row["starts_at"] ?? ""),
    ends_at: typeof row["ends_at"] === "string" ? row["ends_at"] : null,
  };
}

/** The ranked part of a public league's table: the season, or one week (Monday, SAST) when `week` is given. */
export async function fetchPublicLeagueStandings(
  key: string,
  week?: string,
  limit = 20,
): Promise<PublicLeagueRow[]> {
  const { data, error } = await db.rpc("public_league_standings", {
    p_key: key,
    p_limit: limit,
    ...(week ? { p_week: week } : {}),
  });
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    rank: n(r["rank"]),
    username: typeof r["username"] === "string" ? r["username"] : "",
    avatar_url: typeof r["avatar_url"] === "string" ? r["avatar_url"] : null,
    picks_settled: n(r["picks_settled"]),
    correct: n(r["correct"]),
    points: n(r["points"]),
    accuracy: n(r["accuracy"]),
  }));
}

/** This week's Betway Premiership points board (Monday to Sunday, SAST; same scoring as Leaderboards > Points). */
export function fetchPslWeeklyBoard(limit = 10): Promise<ScoreRow[]> {
  return fetchScoreBoard("week", PSL_NAME, limit);
}
