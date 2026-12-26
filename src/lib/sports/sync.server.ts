import { activeCompetitions, type CompetitionKey } from "./competitions";
import { normaliseTeam } from "../pfie/teams";
import { isPfieIngestCompetition } from "../pfie/launch-scope";
import type { SportsProvider } from "./provider";
import type { NormalisedFixture } from "./types";

/** The part of the Supabase admin client the sync uses, so it can be faked in tests. */
export interface FixtureStore {
  /** provider_refs that are already finished and must not be overwritten. */
  finishedRefs(provider: string, refs: string[]): Promise<Set<string>>;
  upsert(rows: NormalisedFixture[]): Promise<void>;
  /** Fixtures that kicked off between since and now and have no final status. */
  openSince(
    since: Date,
    now: Date,
    priority?: boolean,
    /** Priority runs only: also list matches more than a day old whose picks are still open. Default true. */
    withOlder?: boolean,
  ): Promise<
    {
      provider: string;
      providerRef: string;
      competition: string;
      home: string;
      away: string;
      kickoffAt: string;
    }[]
  >;
}

export interface SyncReport {
  ok: true;
  calls: number;
  upserted: number;
  skipped: { key: string; reason: string }[];
  /** PFIE competitions whose result observations were queried in this run. */
  competitionKeys?: CompetitionKey[];
}

const DAY = 24 * 3600 * 1000;

/** Yesterday to 14 days ahead. One provider call per competition. */
export async function syncFixtures(
  provider: SportsProvider,
  store: FixtureStore,
  now = new Date(),
): Promise<SyncReport> {
  const { fixtures, calls, skipped } = await provider.listFixtures(
    new Date(now.getTime() - DAY),
    new Date(now.getTime() + 14 * DAY),
  );
  const finished = await store.finishedRefs(
    provider.name,
    fixtures.map((f) => f.providerRef),
  );
  // A finished fixture keeps its final score; the provider must not move it back to scheduled or live.
  const rows = fixtures.filter((f) => !finished.has(f.providerRef));
  if (rows.length) await store.upsert(rows);
  return { ok: true, calls, upserted: rows.length, skipped };
}

/**
 * The same window, one competition at a time, writing each competition's fixtures as soon as they are verified.
 * Stops starting new competitions once `budgetMs` has passed, so a serverless time limit can never throw away work
 * that was already done (before 15 Nov a 21-competition run timed out before its single write and published
 * nothing). The caller passes `keys` least-recently-synced first and calls again for the rest.
 */
export async function syncFixturesByCompetition(
  provider: SportsProvider,
  store: FixtureStore,
  keys: CompetitionKey[],
  opts: { now?: Date; budgetMs?: number; clock?: () => number } = {},
): Promise<SyncReport & { done: CompetitionKey[]; remaining: CompetitionKey[] }> {
  const now = opts.now ?? new Date();
  const clock = opts.clock ?? (() => Date.now());
  const started = clock();
  const budget = opts.budgetMs ?? 150_000;
  const from = new Date(now.getTime() - DAY);
  const to = new Date(now.getTime() + 14 * DAY);
  const report = {
    ok: true as const,
    calls: 0,
    upserted: 0,
    skipped: [] as { key: string; reason: string }[],
    done: [] as CompetitionKey[],
    remaining: [] as CompetitionKey[],
  };
  for (const key of keys) {
    if (clock() - started > budget) {
      report.remaining.push(key);
      continue;
    }
    const r = await provider.listFixtures(from, to, { only: [key] });
    report.calls += r.calls;
    report.skipped.push(...r.skipped);
    const finished = await store.finishedRefs(
      provider.name,
      r.fixtures.map((f) => f.providerRef),
    );
    const rows = r.fixtures.filter((f) => !finished.has(f.providerRef));
    if (rows.length) await store.upsert(rows);
    report.upserted += rows.length;
    report.done.push(key);
  }
  return report;
}

/** Unresolved fixtures remain eligible for a verified result update for 30 days after kick-off. */
export const RESULTS_LOOKBACK_DAYS = 30;
/** Keep unresolved picks/duels on the priority result feed for a full day after kick-off. */
export const PRIORITY_RESULTS_LOOKBACK_HOURS = 24;
/** Pass a wider batch of unresolved fixtures into one PFIE result lookup without adding provider calls. */
export const RESULTS_TARGET_FIXTURE_LIMIT = 12;
/**
 * Spend saving (owner, 12 Dec 2026): in the hourly standard run, a match more than STALE_RESULT_AFTER_HOURS past
 * kick-off is only re-checked every STALE_RESULT_EVERY_HOURS hours. Matches with open picks or duels are not
 * affected: the five-minute settlement watchdog (priority runs) keeps checking those on its own cadence.
 */
export const STALE_RESULT_AFTER_HOURS = 72;
export const STALE_RESULT_EVERY_HOURS = 6;
export function dueStandardResultFixtures<T extends { kickoffAt: string }>(
  open: readonly T[],
  now: Date,
): T[] {
  const staleSlot = Math.floor(now.getTime() / (60 * 60 * 1000)) % STALE_RESULT_EVERY_HOURS === 0;
  if (staleSlot) return [...open];
  const cutoff = now.getTime() - STALE_RESULT_AFTER_HOURS * 60 * 60 * 1000;
  return open.filter((o) => Date.parse(o.kickoffAt) >= cutoff);
}

/**
 * Matches that ended more than a day ago with picks still open are looked up in one five-minute slot out of seven
 * (every 35 minutes), not on every two- and five-minute run: a few matches no source has a result for kept the results
 * engine and the database busy around the clock (26 Dec 2026). Seven shares no factor with the usual batch counts, so
 * every batch still gets its turn. `private.cron_has_work` in the database uses the same rule for the two-minute job.
 */
export function olderOpenPicksDue(now: Date): boolean {
  return Math.floor(now.getTime() / (5 * 60_000)) % 7 === 0;
}

export async function syncResults(
  provider: SportsProvider,
  store: FixtureStore,
  now = new Date(),
  options: {
    force?: boolean;
    only?: CompetitionKey[];
    priority?: boolean;
    /**
     * Read only the free structured scoreboard (no search, no model) through `listFeedFinals`. Competitions without
     * such a feed are left for the usual results runs.
     */
    feedOnly?: boolean;
    /** Priority runs: include matches more than a day old with open picks. Left out, they are included. */
    withOlder?: boolean;
    /** Called after each competition's results are saved, so settlement does not wait for the whole run. */
    afterUpsert?: () => Promise<void>;
    /** Stop starting new competitions after this long; the next run picks them up. */
    budgetMs?: number;
    clock?: () => number;
    /** Competitions read at the same time. Above 1 needs `createWorker`. */
    concurrency?: number;
    /** A separate provider for each extra worker, so API usage stays attributed to the right competition. */
    createWorker?: () => Promise<SportsProvider>;
  } = {},
): Promise<SyncReport> {
  const since = new Date(
    now.getTime() -
      (options.priority
        ? PRIORITY_RESULTS_LOOKBACK_HOURS * 60 * 60 * 1000
        : RESULTS_LOOKBACK_DAYS * DAY),
  );
  const openAll = await store.openSince(
    since,
    now,
    options.priority ?? false,
    options.withOlder ?? true,
  );
  const open =
    options.priority || options.force ? openAll : dueStandardResultFixtures(openAll, now);
  if (open.length === 0)
    return { ok: true, calls: 0, upserted: 0, skipped: [], competitionKeys: [] };

  const names = new Set(open.filter((o) => o.provider === provider.name).map((o) => o.competition));
  const only = activeCompetitions()
    .filter(
      (c) =>
        names.has(c.name) &&
        (provider.name !== "pfie" || options.priority || isPfieIngestCompetition(c.key)) &&
        (!options.only || options.only.includes(c.key)),
    )
    .map((c) => c.key) as CompetitionKey[];
  if (only.length === 0)
    return {
      ok: true,
      calls: 0,
      upserted: 0,
      skipped: [{ key: "csv", reason: "open fixtures are not from a provider competition" }],
      competitionKeys: [],
    };

  // One provider call per competition, each saved as soon as it returns: a slow run that is cut off keeps what
  // it verified. Priority runs take the competitions that have just finished first (they can still settle within
  // 15 minutes), then rotate through the older backlog.
  const nameOf = (key: CompetitionKey) => activeCompetitions().find((c) => c.key === key)?.name;
  const slot = Math.floor(now.getTime() / (5 * 60 * 1000));
  const latest = (key: CompetitionKey) =>
    Math.max(
      ...open.filter((o) => o.competition === nameOf(key)).map((o) => Date.parse(o.kickoffAt)),
    );
  const justFinished = (key: CompetitionKey) => now.getTime() - latest(key) < 4 * 60 * 60 * 1000;
  let ordered = only;
  if (options.priority) {
    // Both groups rotate every five minutes: a fixed order let the same few competitions take every run.
    const rotate = (keys: CompetitionKey[]) => {
      const turn = keys.length ? slot % keys.length : 0;
      return [...keys.slice(turn), ...keys.slice(0, turn)];
    };
    ordered = [
      ...rotate(only.filter(justFinished).sort((a, b) => latest(b) - latest(a))),
      ...rotate(only.filter((k) => !justFinished(k))),
    ];
  }

  const providerOpen = open.filter((o) => o.provider === provider.name);
  const openByTeams = new Map<string, typeof providerOpen>();
  const teamKey = (competition: string, home: string, away: string) =>
    `${competition.trim().toLowerCase()}|${normaliseTeam(home)}|${normaliseTeam(away)}`;
  for (const fixture of providerOpen) {
    const key = teamKey(fixture.competition, fixture.home, fixture.away);
    const bucket = openByTeams.get(key) ?? [];
    bucket.push(fixture);
    openByTeams.set(key, bucket);
  }

  const skipped: { key: string; reason: string }[] = [];
  const done: CompetitionKey[] = [];
  let calls = 0;
  let upserted = 0;
  const clock = options.clock ?? (() => Date.now());
  const started = clock();
  let saving: Promise<void> = Promise.resolve();
  const syncOne = async (worker: SportsProvider, key: CompetitionKey) => {
    const name = nameOf(key);
    const mine = open
      .filter((o) => o.competition === name && o.provider === provider.name)
      .sort((a, b) =>
        options.priority
          ? a.kickoffAt.localeCompare(b.kickoffAt)
          : b.kickoffAt.localeCompare(a.kickoffAt),
      );
    if (mine.length === 0) return;
    const batchCount = Math.ceil(mine.length / RESULTS_TARGET_FIXTURE_LIMIT);
    const cronSlot = Math.floor(now.getTime() / ((options.priority ? 5 : 30) * 60 * 1000));
    // A match that has just finished is always in this run's batch; older ones take turns.
    const hasFresh = options.priority && justFinished(key);
    const queue = hasFresh ? [...mine].reverse() : mine;
    const batchIndex = hasFresh ? 0 : cronSlot % batchCount;
    const batch = queue.slice(
      batchIndex * RESULTS_TARGET_FIXTURE_LIMIT,
      (batchIndex + 1) * RESULTS_TARGET_FIXTURE_LIMIT,
    );
    const earliest = new Date(Math.min(...batch.map((fixture) => Date.parse(fixture.kickoffAt))));
    const listOptions = {
      only: [key],
      fixtures: batch.map((fixture) => ({
        home: fixture.home,
        away: fixture.away,
        kickoffAt: fixture.kickoffAt,
      })),
      ...(options.force ? { force: true } : {}),
      ...(options.priority ? { priority: true } : {}),
    };
    if (options.feedOnly && !worker.listFeedFinals) {
      skipped.push({
        key,
        reason: "no structured scoreboard feed; left for the usual results run",
      });
      return;
    }
    const r =
      options.feedOnly && worker.listFeedFinals
        ? await worker.listFeedFinals(earliest, now, listOptions)
        : await worker.listResults(earliest, now, listOptions);
    // Do not filter returned results by the requested provider_ref: PFIE may legitimately return a verified
    // terminal result for a fixture absent from or mislabelled in the current schedule.
    const found = r.fixtures;
    skipped.push(...r.skipped);
    calls += r.calls;

    // Provider result pages often use official short names (AGF/Aarhus, FC Iberia/Iberia Tbilisi)
    // that differ from the original fixture label. Match only the same competition, canonical home/away
    // pairing and a kick-off within 15 minutes. If duplicate aliases represent the same fixture, update
    // each stored provider_ref so no duplicate row remains indefinitely scheduled.
    const rowsByRef = new Map<string, NormalisedFixture>();
    for (const result of found) {
      const candidates =
        openByTeams.get(teamKey(result.competition, result.home, result.away)) ?? [];
      const resultKickoff = Date.parse(result.kickoffAt);
      let matchedExisting = false;
      for (const candidate of candidates) {
        const candidateKickoff = Date.parse(candidate.kickoffAt);
        if (
          !Number.isFinite(resultKickoff) ||
          !Number.isFinite(candidateKickoff) ||
          Math.abs(resultKickoff - candidateKickoff) > 15 * 60 * 1000
        )
          continue;
        matchedExisting = true;
        rowsByRef.set(candidate.providerRef, {
          ...result,
          provider: candidate.provider,
          providerRef: candidate.providerRef,
          competition: candidate.competition,
          home: candidate.home,
          away: candidate.away,
          kickoffAt: candidate.kickoffAt,
        });
      }

      // PFIE can verify a result for a match missing from (or mislabelled in) the fixture schedule. The provider
      // only returns publishable decisions; persist a verified terminal result under its own canonical provider_ref
      // instead of silently dropping it because no unresolved row has the same teams and kick-off.
      if (
        !matchedExisting &&
        result.provider === provider.name &&
        result.status !== "scheduled" &&
        result.status !== "live"
      ) {
        rowsByRef.set(result.providerRef, result);
      }
    }
    const rows = [...rowsByRef.values()];
    done.push(key);
    if (rows.length) {
      await store.upsert(rows);
      upserted += rows.length;
      // One settlement pass at a time.
      saving = saving.then(() => options.afterUpsert?.());
      await saving;
    }
  };

  const width = options.createWorker ? Math.max(1, options.concurrency ?? 1) : 1;
  const queue = [...ordered];
  await Promise.all(
    Array.from({ length: Math.min(width, queue.length) }, async (_, index) => {
      const worker = index === 0 ? provider : await options.createWorker!();
      for (let key = queue.shift(); key; key = queue.shift()) {
        if (options.budgetMs !== undefined && clock() - started > options.budgetMs) {
          skipped.push({ key, reason: "out of time; next run" });
          continue;
        }
        try {
          await syncOne(worker, key);
        } catch (error) {
          // One competition's failure must not stop the others.
          console.error("sync-results competition failed", key, error);
          skipped.push({ key, reason: "failed; next run" });
        }
      }
    }),
  );
  return { ok: true, calls, upserted, skipped, competitionKeys: done };
}
