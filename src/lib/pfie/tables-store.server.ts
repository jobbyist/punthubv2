/** Standings/history store on the service-role client. Server only. */
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

import {
  completedMatchCounts,
  dedupeCompletedMatches,
  type CompletedMatchEvidence,
} from "./history";
import {
  MATCHDAY_OPEN_AHEAD_MS,
  MATCHDAY_OPEN_BEHIND_MS,
  type SyncStatusRow,
  type TablesStore,
} from "./tables";
import type { StandingRow } from "./standings";

import { displayTeamName } from "./teams";

const db = supabaseAdmin as unknown as SupabaseClient;

async function canonicalCompetitionTeams(competition: string): Promise<string[]> {
  const { data: standings, error: standingsError } = await db
    .from("league_standings")
    .select("team, season, synced_at")
    .eq("competition", competition)
    .order("synced_at", { ascending: false })
    .limit(200);
  if (standingsError)
    throw new Error(`league_standings team identities: ${standingsError.message}`);
  const rows = (standings ?? []) as { team: string; season: string; synced_at: string }[];
  if (rows.length) {
    const latestSeason = rows[0]!.season;
    return [...new Set(rows.filter((row) => row.season === latestSeason).map((row) => row.team))];
  }
  const { data: fixtures, error: fixtureError } = await db
    .from("fixtures")
    .select("home, away")
    .eq("competition", competition)
    .limit(1000);
  if (fixtureError) throw new Error(`fixture team identities: ${fixtureError.message}`);
  const names = new Set<string>();
  for (const row of (fixtures ?? []) as { home: string; away: string }[]) {
    names.add(row.home);
    names.add(row.away);
  }
  return [...names];
}

/** Every verified result of a competition: finished fixtures plus the history table. */
async function completedEvidence(
  competition: string,
  since?: string,
): Promise<CompletedMatchEvidence[]> {
  const [fixtures, history] = await Promise.all([
    db
      .from("fixtures")
      .select("home, away, kickoff_at, home_score, away_score")
      .eq("competition", competition)
      .eq("status", "finished")
      .not("home_score", "is", null)
      .not("away_score", "is", null)
      .gte("kickoff_at", since ? `${since}T00:00:00Z` : "1970-01-01T00:00:00Z")
      .order("kickoff_at", { ascending: false })
      .limit(2000),
    db
      .from("team_results")
      .select("home, away, match_date, home_score, away_score")
      .eq("competition", competition)
      .gte("match_date", since ?? "1970-01-01")
      .order("match_date", { ascending: false })
      .limit(2000),
  ]);
  if (fixtures.error) throw new Error(`verified fixtures: ${fixtures.error.message}`);
  if (history.error) throw new Error(`verified history: ${history.error.message}`);
  const dateInSast = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return [
    ...(
      (fixtures.data ?? []) as {
        home: string;
        away: string;
        kickoff_at: string;
        home_score: number;
        away_score: number;
      }[]
    ).map((r) => ({
      matchDate: dateInSast.format(new Date(r.kickoff_at)),
      home: r.home,
      away: r.away,
      homeScore: r.home_score,
      awayScore: r.away_score,
      kickoffAt: r.kickoff_at,
    })),
    ...(
      (history.data ?? []) as {
        home: string;
        away: string;
        match_date: string;
        home_score: number;
        away_score: number;
      }[]
    ).map((r) => ({
      matchDate: r.match_date,
      home: r.home,
      away: r.away,
      homeScore: r.home_score,
      awayScore: r.away_score,
    })),
  ];
}

export function createTablesStore(): TablesStore {
  return {
    async statuses() {
      const { data, error } = await db
        .from("sync_status")
        .select("job, scope, last_attempt_at, last_success_at, consecutive_failures");
      if (error) throw new Error(`sync_status: ${error.message}`);
      return ((data ?? []) as Record<string, unknown>[]).map((r): SyncStatusRow => ({
        job: r["job"] as SyncStatusRow["job"],
        scope: r["scope"] as string,
        lastAttemptAt: (r["last_attempt_at"] as string | null) ?? null,
        lastSuccessAt: (r["last_success_at"] as string | null) ?? null,
        consecutiveFailures: (r["consecutive_failures"] as number) ?? 0,
      }));
    },
    async latestFinished(since) {
      const { data, error } = await db
        .from("fixtures")
        .select("competition, kickoff_at")
        .eq("status", "finished")
        .gte("kickoff_at", since.toISOString())
        .limit(2000);
      if (error) throw new Error(`fixtures: ${error.message}`);
      const out = new Map<string, number>();
      for (const r of (data ?? []) as { competition: string; kickoff_at: string }[])
        // Full time is about 110 minutes after kick-off; a table read before then cannot include the result.
        out.set(
          r.competition,
          Math.max(out.get(r.competition) ?? 0, Date.parse(r.kickoff_at) + 110 * 60_000),
        );
      return out;
    },
    async matchdayInProgress(now) {
      const { data, error } = await db
        .from("fixtures")
        .select("competition")
        .in("status", ["scheduled", "live"])
        .gte("kickoff_at", new Date(now.getTime() - MATCHDAY_OPEN_BEHIND_MS).toISOString())
        .lte("kickoff_at", new Date(now.getTime() + MATCHDAY_OPEN_AHEAD_MS).toISOString())
        .limit(500);
      if (error) throw new Error(`fixtures: ${error.message}`);
      return new Set(((data ?? []) as { competition: string }[]).map((r) => r.competition));
    },
    async finishedFixtureCount(competition, from, to) {
      const { count, error } = await db
        .from("fixtures")
        .select("id", { count: "exact", head: true })
        .eq("competition", competition)
        .eq("status", "finished")
        .gte("kickoff_at", from.toISOString())
        .lte("kickoff_at", to.toISOString());
      if (error) throw new Error(`finished fixture count: ${error.message}`);
      return count ?? 0;
    },
    async knownTeams(competition) {
      const names = await canonicalCompetitionTeams(competition);
      return [...new Set(names.map((name) => displayTeamName(competition, name)))];
    },
    async verifiedMatches(competition, since) {
      return dedupeCompletedMatches(
        await completedEvidence(competition, since),
        await canonicalCompetitionTeams(competition),
      );
    },
    async completedCounts(competition) {
      const [fixtures, history] = await Promise.all([
        db
          .from("fixtures")
          .select("home, away, kickoff_at, home_score, away_score")
          .eq("competition", competition)
          .eq("status", "finished")
          .not("home_score", "is", null)
          .not("away_score", "is", null)
          .limit(2000),
        db
          .from("team_results")
          .select("home, away, match_date, home_score, away_score")
          .eq("competition", competition)
          .limit(2000),
      ]);
      if (fixtures.error) throw new Error(`completed fixture counts: ${fixtures.error.message}`);
      if (history.error) throw new Error(`historical result counts: ${history.error.message}`);
      const dateInSast = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Johannesburg",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
      const rows: CompletedMatchEvidence[] = [
        ...(
          (fixtures.data ?? []) as {
            home: string;
            away: string;
            kickoff_at: string;
            home_score: number;
            away_score: number;
          }[]
        ).map((r) => ({
          matchDate: dateInSast.format(new Date(r.kickoff_at)),
          home: r.home,
          away: r.away,
          homeScore: r.home_score,
          awayScore: r.away_score,
          kickoffAt: r.kickoff_at,
        })),
        ...(
          (history.data ?? []) as {
            home: string;
            away: string;
            match_date: string;
            home_score: number;
            away_score: number;
          }[]
        ).map((r) => ({
          matchDate: r.match_date,
          home: r.home,
          away: r.away,
          homeScore: r.home_score,
          awayScore: r.away_score,
        })),
      ];
      return completedMatchCounts(rows, await canonicalCompetitionTeams(competition));
    },
    async cafGroupStageResults() {
      const [fixtures, history] = await Promise.all([
        db
          .from("fixtures")
          .select("home, away, kickoff_at, home_score, away_score")
          .eq("competition", "CAF Confederation Cup")
          .eq("status", "finished")
          .not("home_score", "is", null)
          .not("away_score", "is", null)
          .gte("kickoff_at", "2026-11-27T00:00:00Z")
          .lt("kickoff_at", "2027-02-01T00:00:00Z")
          .order("kickoff_at"),
        db
          .from("team_results")
          .select("home, away, match_date, home_score, away_score")
          .eq("competition", "CAF Confederation Cup")
          .gte("match_date", "2026-11-27")
          .lt("match_date", "2027-02-01")
          .order("match_date"),
      ]);
      if (fixtures.error) throw new Error(`completed CAF fixtures: ${fixtures.error.message}`);
      if (history.error) throw new Error(`historical CAF results: ${history.error.message}`);
      const dateInSast = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Johannesburg",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
      const rows: CompletedMatchEvidence[] = [
        ...(
          (fixtures.data ?? []) as {
            home: string;
            away: string;
            kickoff_at: string;
            home_score: number;
            away_score: number;
          }[]
        ).map((r) => ({
          matchDate: dateInSast.format(new Date(r.kickoff_at)),
          home: r.home,
          away: r.away,
          homeScore: r.home_score,
          awayScore: r.away_score,
          kickoffAt: r.kickoff_at,
        })),
        ...(
          (history.data ?? []) as {
            home: string;
            away: string;
            match_date: string;
            home_score: number;
            away_score: number;
          }[]
        ).map((r) => ({
          matchDate: r.match_date,
          home: r.home,
          away: r.away,
          homeScore: r.home_score,
          awayScore: r.away_score,
        })),
      ];
      return dedupeCompletedMatches(
        rows,
        await canonicalCompetitionTeams("CAF Confederation Cup"),
      ).map((row) => ({
        home: row.home,
        away: row.away,
        kickoffAt: row.kickoffAt ?? `${row.matchDate}T12:00:00.000Z`,
        homeScore: row.homeScore,
        awayScore: row.awayScore,
      }));
    },
    async currentStandings(key, season): Promise<StandingRow[]> {
      const { data, error } = await db
        .from("league_standings")
        .select(
          "group_name, position, team, played, won, drawn, lost, goals_for, goals_against, points",
        )
        .eq("competition_key", key)
        .eq("season", season)
        .order("position");
      if (error) throw new Error(`league_standings: ${error.message}`);
      return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
        ...(typeof r["group_name"] === "string" && r["group_name"]
          ? { group: r["group_name"] as string }
          : {}),
        position: r["position"] as number,
        team: r["team"] as string,
        played: r["played"] as number,
        won: r["won"] as number,
        drawn: r["drawn"] as number,
        lost: r["lost"] as number,
        goalsFor: r["goals_for"] as number,
        goalsAgainst: r["goals_against"] as number,
        points: r["points"] as number,
      }));
    },
    async standingsPublished(key, season): Promise<{ at: string; domain: string } | null> {
      const { data, error } = await db
        .from("league_standings")
        .select("synced_at, source_domain")
        .eq("competition_key", key)
        .eq("season", season)
        .order("synced_at", { ascending: false })
        .limit(1);
      if (error) throw new Error(`league_standings published: ${error.message}`);
      const row = (data ?? [])[0] as
        { synced_at?: string; source_domain?: string | null } | undefined;
      return row?.synced_at ? { at: row.synced_at, domain: row.source_domain ?? "" } : null;
    },
    async replaceStandings(input) {
      const { data, error } = await db.rpc("replace_standings", {
        p_key: input.key,
        p_competition: input.competition,
        p_season: input.season,
        p_rows: input.rows.map((row) => ({
          ...row,
          team: displayTeamName(input.competition, row.team),
        })),
        p_source_domain: input.domain,
        p_source_url: input.url,
      });
      if (error) throw new Error(`replace_standings: ${error.message}`);
      return (data as number) ?? 0;
    },
    async insertHistory(rows) {
      const { data, error } = await db.rpc("insert_team_results", { p_rows: rows });
      if (error) throw new Error(`insert_team_results: ${error.message}`);
      return (data as number) ?? 0;
    },
    async record(job, scope, ok, err, meta) {
      const { error } = await db.rpc("record_sync", {
        p_job: job,
        p_scope: scope,
        p_ok: ok,
        p_error: err,
        p_meta: meta,
      });
      if (error) throw new Error(`record_sync: ${error.message}`);
    },
  };
}
