/**
 * League tables from ESPN's free standings feed, checked in code against Puntr's own verified results.
 *
 * Why (owner, 19 Dec 2026: "fix the standings so they stay up to date"): the web-page path needs two publishers'
 * pages to agree, read through Parallel. Pages change layout, print stale dates or name clubs differently, so whole
 * tables sat unchanged for days (Champions League and Conference League from 1 to 19 Dec) while still costing about
 * US$20 a month. The feed is structured JSON with no key and no cost, and it is the same publisher whose final scores
 * already settle picks on their own (owner, 12 Dec 2026).
 *
 * A feed table is published only when:
 * 1. Its own arithmetic holds (team count, P = W + D + L, points against the record, ordered by points).
 * 2. Against the last published table, every change is explained by Puntr's verified results: for each club that has
 *    played since, its latest results in Puntr add up to exactly the wins, draws, losses, goals and points the feed
 *    added. Any club the feed and Puntr disagree on stops the update. Clubs whose new matches Puntr does not hold
 *    yet cannot contradict it, but at least half the changed clubs must be confirmed.
 * A competition with no published table yet takes its first table from the feed after the arithmetic checks; every
 * update after that is checked as above.
 */
import type { CompetitionKey } from "@/lib/sports/competitions";

import type { CompletedMatchEvidence } from "./history";
import type { StandingRow } from "./standings";
import { normaliseTeam, resolveTeam } from "./teams";

/** ESPN league slugs for every competition with a league table. */
export const ESPN_STANDINGS_LEAGUES: Partial<Record<CompetitionKey, string>> = {
  psl: "rsa.1",
  epl: "eng.1",
  championship: "eng.2",
  laliga: "esp.1",
  seriea: "ita.1",
  bundesliga: "ger.1",
  ligue1: "fra.1",
  ucl: "uefa.champions",
  uecl: "uefa.europa.conf",
  uel: "uefa.europa",
  eredivisie: "ned.1",
  primeira: "por.1",
  "saudi-pro": "ksa.1",
  "sa-championship": "rsa.2",
  "scottish-prem": "sco.1",
  "super-lig": "tur.1",
  "belgian-pro": "bel.1",
};

/**
 * Tables refreshed only from the feed. They never fall back to the paid web-page path, so they add nothing to the
 * Parallel budget. The ten launch tables still fall back to the page path if the feed fails a check.
 */
export const STANDINGS_FEED_ONLY_KEYS = [
  "uel",
  "eredivisie",
  "primeira",
  "saudi-pro",
  "sa-championship",
  "scottish-prem",
  "super-lig",
  "belgian-pro",
] as const satisfies readonly CompetitionKey[];

export function isFeedOnlyStandings(key: CompetitionKey): boolean {
  return (STANDINGS_FEED_ONLY_KEYS as readonly CompetitionKey[]).includes(key);
}

export function espnStandingsUrl(league: string, season: string): string {
  const url = new URL(`https://site.api.espn.com/apis/v2/sports/soccer/${league}/standings`);
  url.searchParams.set("season", season);
  return url.toString();
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function stat(stats: unknown[], name: string): number | null {
  const item = stats.find((value) => isObject(value) && value["name"] === name);
  if (!isObject(item)) return null;
  const value = item["value"];
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : null;
}

/** The season's single table from an ESPN standings payload, or null when it is missing or incomplete. */
export function parseEspnStandings(
  payload: unknown,
  season: string,
  expectedTeams: number,
): StandingRow[] | null {
  if (!isObject(payload) || !Array.isArray(payload["children"])) return null;
  const tables = payload["children"]
    .filter(isObject)
    .map((child) => child["standings"])
    .filter(isObject)
    .filter((table) => Array.isArray(table["entries"]));
  // A competition with several tables (groups, conferences) is not a single league table.
  if (tables.length !== 1) return null;
  const table = tables[0]!;
  if (table["season"] !== undefined && Number(table["season"]) !== Number(season)) return null;
  const entries = table["entries"] as unknown[];
  if (entries.length !== expectedTeams) return null;
  const rows: StandingRow[] = [];
  for (const [index, entry] of entries.entries()) {
    if (!isObject(entry) || !isObject(entry["team"]) || !Array.isArray(entry["stats"])) return null;
    const rawName = entry["team"]["displayName"] ?? entry["team"]["name"];
    if (typeof rawName !== "string" || !rawName.trim()) return null;
    const stats = entry["stats"];
    const values = {
      played: stat(stats, "gamesPlayed"),
      won: stat(stats, "wins"),
      drawn: stat(stats, "ties"),
      lost: stat(stats, "losses"),
      goalsFor: stat(stats, "pointsFor"),
      goalsAgainst: stat(stats, "pointsAgainst"),
      points: stat(stats, "points"),
    };
    if (Object.values(values).some((value) => value === null)) return null;
    rows.push({
      position: stat(stats, "rank") ?? index + 1,
      team: rawName.trim(),
      ...(values as Omit<StandingRow, "position" | "team" | "group">),
    });
  }
  return rows.sort((a, b) => a.position - b.position);
}

/** Largest points deduction accepted without question; anything bigger stops the update. */
const MAX_DEDUCTION = 15;

/** Arithmetic and order checks on one table. Returns the first problem, or null. */
export function feedTableProblem(rows: StandingRow[], expectedTeams: number): string | null {
  if (rows.length !== expectedTeams) return `team_count_${rows.length}_expected_${expectedTeams}`;
  const names = new Set<string>();
  const positions = new Set<number>();
  for (const row of rows) {
    if (positions.has(row.position)) return `duplicate_position_${row.position}`;
    positions.add(row.position);
    const key = normaliseTeam(row.team);
    if (!key || names.has(key)) return `duplicate_team_${row.team}`;
    names.add(key);
    const counts = [row.played, row.won, row.drawn, row.lost, row.goalsFor, row.goalsAgainst];
    if (counts.some((value) => !Number.isInteger(value) || value < 0))
      return `negative_value_${row.team}`;
    if (row.won + row.drawn + row.lost !== row.played) return `played_not_w_d_l_${row.team}`;
    const earned = 3 * row.won + row.drawn;
    if (row.points > earned || row.points < earned - MAX_DEDUCTION)
      return `points_not_record_${row.team}`;
    if (row.position < 1 || row.position > expectedTeams)
      return `position_out_of_range_${row.team}`;
  }
  for (let i = 1; i < rows.length; i++) {
    if (rows[i]!.position < rows[i - 1]!.position) return "positions_not_in_order";
    if (rows[i]!.points > rows[i - 1]!.points) return `points_out_of_order_${rows[i]!.team}`;
  }
  return null;
}

export interface FeedCheck {
  ok: boolean;
  /** Why the table was refused (ok false). */
  reason?: string;
  /** No table had been published, so the feed table is the first one. */
  firstTable: boolean;
  /** Clubs with matches since the last table. */
  changed: number;
  /** Changed clubs whose new matches all match Puntr's verified results. */
  confirmed: number;
  /** Changed clubs whose new matches Puntr does not hold yet. */
  unconfirmed: string[];
}

interface Tally {
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
}

/**
 * Checks a feed table against the last published table and Puntr's verified results (see the file comment).
 * `matches` are deduplicated verified results of the competition, any age. `previousAt` is when the last
 * table was published: only matches kicked off after it can explain a change, so an older match never
 * stands in for one Puntr is missing. A club whose new matches Puntr doesn't all hold is unconfirmed,
 * not a disagreement.
 */
export function crossCheckFeedTable(input: {
  feed: StandingRow[];
  previous: StandingRow[];
  matches: CompletedMatchEvidence[];
  knownTeams?: readonly string[];
  previousAt?: string | null;
}): FeedCheck {
  const known = input.knownTeams ?? [];
  const identity = (name: string) => {
    const resolved = known.length ? resolveTeam(name, known) : null;
    return normaliseTeam(resolved && resolved !== "ambiguous" ? resolved : name);
  };
  const base = {
    firstTable: input.previous.length === 0,
    changed: 0,
    confirmed: 0,
    unconfirmed: [] as string[],
  };
  if (input.previous.length === 0) return { ok: true, ...base };

  if (input.previous.length !== input.feed.length) {
    return {
      ok: false,
      reason: `team_count_changed_${input.previous.length}_to_${input.feed.length}`,
      ...base,
    };
  }
  const previous = new Map(input.previous.map((row) => [identity(row.team), row]));
  const when = (m: CompletedMatchEvidence) => m.kickoffAt ?? `${m.matchDate}T12:00:00.000Z`;
  const after = input.previousAt ? Date.parse(input.previousAt) : Number.NaN;
  const sinceTable = Number.isFinite(after)
    ? input.matches.filter((m) => Date.parse(when(m)) > after)
    : input.matches;
  const byTeam = new Map<string, CompletedMatchEvidence[]>();
  for (const match of sinceTable) {
    for (const side of [match.home, match.away]) {
      const key = identity(side);
      byTeam.set(key, [...(byTeam.get(key) ?? []), match]);
    }
  }
  let changed = 0;
  let confirmed = 0;
  const unconfirmed: string[] = [];
  // Reports the counts reached so far, for the sync log.
  const refuse = (reason: string): FeedCheck => ({
    ok: false,
    reason,
    ...base,
    changed,
    confirmed,
    unconfirmed: [...unconfirmed],
  });
  for (const row of input.feed) {
    const key = identity(row.team);
    const old = previous.get(key);
    if (!old) return refuse(`team_not_in_previous_table_${row.team}`);
    const delta = {
      played: row.played - old.played,
      won: row.won - old.won,
      drawn: row.drawn - old.drawn,
      lost: row.lost - old.lost,
      goalsFor: row.goalsFor - old.goalsFor,
      goalsAgainst: row.goalsAgainst - old.goalsAgainst,
      points: row.points - old.points,
    };
    const counts = [
      delta.played,
      delta.won,
      delta.drawn,
      delta.lost,
      delta.goalsFor,
      delta.goalsAgainst,
    ];
    if (counts.some((value) => value < 0)) return refuse(`record_went_backwards_${row.team}`);
    if (delta.played === 0) {
      if (Object.values(delta).some((value) => value !== 0))
        return refuse(`changed_without_a_match_${row.team}`);
      continue;
    }
    changed++;
    if (delta.points !== 3 * delta.won + delta.drawn)
      return refuse(`points_change_not_results_${row.team}`);
    const recent = (byTeam.get(key) ?? [])
      .sort((a, b) => when(b).localeCompare(when(a)))
      .slice(0, delta.played);
    if (recent.length < delta.played) {
      unconfirmed.push(row.team);
      continue;
    }
    const tally: Tally = { won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 };
    for (const match of recent) {
      const home = identity(match.home) === key;
      const scored = home ? match.homeScore : match.awayScore;
      const conceded = home ? match.awayScore : match.homeScore;
      tally.goalsFor += scored;
      tally.goalsAgainst += conceded;
      if (scored > conceded) tally.won++;
      else if (scored === conceded) tally.drawn++;
      else tally.lost++;
    }
    const agrees =
      tally.won === delta.won &&
      tally.drawn === delta.drawn &&
      tally.lost === delta.lost &&
      tally.goalsFor === delta.goalsFor &&
      tally.goalsAgainst === delta.goalsAgainst;
    if (!agrees) {
      return refuse(
        `results_disagree_${row.team}: feed +${delta.won}-${delta.drawn}-${delta.lost} ${delta.goalsFor}:${delta.goalsAgainst}, ` +
          `Puntr +${tally.won}-${tally.drawn}-${tally.lost} ${tally.goalsFor}:${tally.goalsAgainst}`,
      );
    }
    confirmed++;
  }
  if (changed > 0 && confirmed * 2 < changed) {
    return {
      ok: false,
      reason: `too_few_confirmed_${confirmed}_of_${changed}`,
      ...base,
      changed,
      confirmed,
      unconfirmed,
    };
  }
  return { ok: true, ...base, changed, confirmed, unconfirmed };
}
