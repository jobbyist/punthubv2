/**
 * The live-score poller. Reads only fixtures in play (kick-off minus 15 minutes to plus 3 hours), one ESPN call
 * per competition feed per kick-off day, and asks API-Sports only about matches ESPN does not cover. Writes
 * `live_scores` and `live_score_feed_health` only. It never reads or writes picks, grading, the PFIE tables or
 * `fixtures`. No member data is sent anywhere: the requests carry only a league and a date.
 */
import type { CompetitionKey } from "@/lib/sports/competitions";

import {
  competitionKeyFor,
  isFeedStale,
  matchFeedToFixtures,
  planPoll,
  POLL_BEFORE_MS,
  SECONDARY_MIN_GAP_MS,
  secondaryCandidates,
  type FeedMatch,
  type LiveScoreRow,
  type LiveSource,
  type WindowFixture,
} from "./core";
import { apiSportsLiveMatches, espnLiveMatches } from "./feeds";

export interface FeedHealth {
  last_attempt_at: string | null;
  last_ok_at: string | null;
}

export interface LiveStore {
  settings(): Promise<{ enabled: boolean; apisportsDisplay: boolean }>;
  /** Fixtures that could be in play: not finished, kicking off in the poll window. */
  windowFixtures(from: Date, to: Date): Promise<WindowFixture[]>;
  upsertScores(rows: LiveScoreRow[]): Promise<void>;
  /** Housekeeping: drop scores older than the poll window. */
  deleteOlderThan(cutoff: Date): Promise<void>;
  health(source: LiveSource): Promise<FeedHealth>;
  recordHealth(
    source: LiveSource,
    h: {
      now: Date;
      ok: boolean;
      attempted: boolean;
      error: string | null;
      polledFixtures: number;
      calls: number;
    },
  ): Promise<void>;
}

export interface EspnFeedDef {
  league: string;
  team?: string;
  rename?: Record<string, string>;
}

export interface PollDeps {
  store: LiveStore;
  now?: () => Date;
  fetch?: (
    url: string,
    init?: { headers?: Record<string, string>; signal?: AbortSignal },
  ) => Promise<{ ok: boolean; status?: number; json(): Promise<unknown> }>;
  espnFeedsFor: (key: CompetitionKey) => EspnFeedDef[];
  apiSports?: { key: string; leagueIds: Partial<Record<CompetitionKey, number>> } | null;
  /** Raises or clears the in-admin alert. */
  alert?: (
    stale: Partial<Record<LiveSource, boolean>>,
    detail: { fixturesInPlay: number },
  ) => Promise<void>;
}

export interface PollReport {
  ok: boolean;
  skipped?: "switch_off" | "no_fixtures_in_play";
  fixturesInPlay: number;
  scored: number;
  espnCalls: number;
  apiSportsCalls: number;
  stale: Partial<Record<LiveSource, boolean>>;
}

const MAX_PARALLEL = 4;

async function inBatches<T, R>(items: T[], worker: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(MAX_PARALLEL, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await worker(items[i]!);
      }
    }),
  );
  return out;
}

export async function runLiveScorePoll(deps: PollDeps): Promise<PollReport> {
  const now = (deps.now ?? (() => new Date()))();
  const doFetch = deps.fetch ?? (globalThis.fetch as unknown as NonNullable<PollDeps["fetch"]>);
  const { store } = deps;
  const settings = await store.settings();
  const empty = { fixturesInPlay: 0, scored: 0, espnCalls: 0, apiSportsCalls: 0, stale: {} };
  if (!settings.enabled) return { ok: true, skipped: "switch_off", ...empty };

  await store.deleteOlderThan(new Date(now.getTime() - 6 * 3_600_000)).catch(() => undefined);
  const candidates = await store.windowFixtures(
    new Date(now.getTime() - 3 * 3_600_000),
    new Date(now.getTime() + POLL_BEFORE_MS),
  );
  const plan = planPoll(candidates, now, (key) => deps.espnFeedsFor(key).length > 0);
  const inPlay = [...plan.espn.flatMap((e) => e.fixtures), ...plan.noEspnCoverage];
  if (inPlay.length === 0) {
    if (deps.alert) await deps.alert({}, { fixturesInPlay: 0 }).catch(() => undefined);
    return { ok: true, skipped: "no_fixtures_in_play", ...empty };
  }

  // Primary: ESPN, one request per feed per kick-off day.
  const jobs = plan.espn.flatMap((e) =>
    deps.espnFeedsFor(e.key).flatMap((feed) => e.days.map((day) => ({ e, feed, day }))),
  );
  const results = await inBatches(jobs, async ({ e, feed, day }) => {
    try {
      const res = await doFetch(
        `https://site.api.espn.com/apis/site/v2/sports/soccer/${feed.league}/scoreboard?dates=${day}`,
        { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8_000) },
      );
      if (!res.ok) throw new Error(`ESPN ${res.status ?? "error"} for ${feed.league}`);
      return {
        key: e.key,
        error: null as string | null,
        matches: espnLiveMatches(await res.json(), feed),
      };
    } catch (error) {
      return {
        key: e.key,
        error: error instanceof Error ? error.message : String(error),
        matches: [] as FeedMatch[],
      };
    }
  });
  const fetchedAt = now.toISOString();
  const rows: LiveScoreRow[] = [];
  for (const e of plan.espn) {
    const feed = results.filter((r) => r.key === e.key).flatMap((r) => r.matches);
    rows.push(...matchFeedToFixtures(e.fixtures, feed, fetchedAt));
  }
  const espnAttempted = jobs.length > 0;
  // Healthy when at least one request answered; every failure is kept so Admin shows which feed failed.
  const espnErrors = [...new Set(results.map((r) => r.error).filter((x): x is string => !!x))];
  const espnHealthy = !espnAttempted || espnErrors.length < results.length;

  // Secondary: only for matches ESPN does not cover, only when display is allowed, and not more than every 2 minutes.
  let apiCalls = 0;
  let apiError: string | null = null;
  let apiAttempted = false;
  const wanted = secondaryCandidates(
    plan,
    new Set(rows.map((r) => r.fixture_id)),
    settings.apisportsDisplay && !!deps.apiSports,
    now,
  );
  if (wanted.length > 0 && deps.apiSports) {
    const prior = await store.health("apisports");
    const last = prior.last_attempt_at ? Date.parse(prior.last_attempt_at) : 0;
    if (now.getTime() - last >= SECONDARY_MIN_GAP_MS) {
      apiAttempted = true;
      const ids = new Set<number>();
      let allMapped = true;
      for (const f of wanted) {
        const key =
          plan.espn.find((e) => e.fixtures.includes(f))?.key ?? competitionKeyFor(f.competition);
        const id = key ? deps.apiSports.leagueIds[key] : undefined;
        if (id) ids.add(id);
        else allMapped = false;
      }
      // One request for every league we know; "all" only when a wanted match has no league ID (still exact-name matched).
      const live = allMapped && ids.size > 0 ? [...ids].join("-") : "all";
      try {
        apiCalls = 1;
        const res = await doFetch(`https://v3.football.api-sports.io/fixtures?live=${live}`, {
          headers: { "x-apisports-key": deps.apiSports.key },
          signal: AbortSignal.timeout(8_000),
        });
        if (!res.ok) throw new Error(`API-Sports ${res.status ?? "error"}`);
        rows.push(
          ...matchFeedToFixtures(wanted, apiSportsLiveMatches(await res.json()), fetchedAt),
        );
      } catch (error) {
        apiError = error instanceof Error ? error.message : String(error);
      }
    }
  }

  // Never overwrite a fresher ESPN row with a second source: one row per fixture, primary first.
  const byFixture = new Map<string, LiveScoreRow>();
  for (const r of rows) if (!byFixture.has(r.fixture_id)) byFixture.set(r.fixture_id, r);
  const final = [...byFixture.values()];
  if (final.length > 0) await store.upsertScores(final);

  await store.recordHealth("espn", {
    now,
    ok: espnHealthy && espnAttempted,
    attempted: espnAttempted,
    error: espnErrors.length ? espnErrors.join("; ").slice(0, 300) : null,
    polledFixtures: plan.espn.reduce((n, e) => n + e.fixtures.length, 0),
    calls: jobs.length,
  });
  if (apiAttempted) {
    await store.recordHealth("apisports", {
      now,
      ok: apiError === null,
      attempted: true,
      error: apiError,
      polledFixtures: wanted.length,
      calls: apiCalls,
    });
  }

  // Stale-feed check: only for the primary feed, and only while fixtures it covers are in play.
  const espnInPlay = plan.espn.reduce((n, e) => n + e.fixtures.length, 0);
  const health = await store.health("espn");
  const windowStart = plan.espn.length
    ? new Date(
        Math.min(...plan.espn.flatMap((e) => e.fixtures.map((f) => Date.parse(f.kickoff_at)))) -
          POLL_BEFORE_MS,
      )
    : null;
  const stale = {
    espn: isFeedStale({
      fixturesInPlay: espnInPlay,
      lastOkAt: health.last_ok_at,
      windowStartedAt: windowStart,
      now,
    }),
  } as Partial<Record<LiveSource, boolean>>;
  if (deps.alert) await deps.alert(stale, { fixturesInPlay: espnInPlay }).catch(() => undefined);

  console.info(
    "live-scores-poll",
    JSON.stringify({
      inPlay: inPlay.length,
      scored: final.length,
      espnCalls: jobs.length,
      apiSportsCalls: apiCalls,
      stale: stale.espn ?? false,
    }),
  );
  return {
    ok: !stale.espn,
    fixturesInPlay: inPlay.length,
    scored: final.length,
    espnCalls: jobs.length,
    apiSportsCalls: apiCalls,
    stale,
  };
}
