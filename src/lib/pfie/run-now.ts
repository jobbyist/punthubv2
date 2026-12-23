/**
 * Admin "Run now" for PFIE jobs. Pure rules only (paths, allow-lists, cool-downs) so they can be tested; the server
 * functions in admin-pfie-operations.functions.ts apply them. A run goes through the same cron endpoints as the
 * schedule, so provider quotas, the spend guard and every corroboration rule apply unchanged. Nothing here grades a pick.
 */

export const RUN_NOW_JOBS = ["results", "fixtures", "standings", "history"] as const;
export type RunNowJob = (typeof RUN_NOW_JOBS)[number];

/** Standings and history exist for the launch competitions only (same list as the scheduled jobs). */
export const RUN_NOW_TABLE_KEYS = [
  "psl",
  "epl",
  "championship",
  "laliga",
  "ucl",
  "uecl",
  "bundesliga",
  "seriea",
  "ligue1",
  "caf-cc",
] as const;

/** Minutes before the same job and competition can be run by hand again. */
export const RUN_NOW_COOLDOWN_MIN: Record<RunNowJob, number> = {
  results: 5,
  fixtures: 30,
  standings: 30,
  history: 30,
};

/** Most manual runs one admin can start in an hour, across all jobs. */
export const RUN_NOW_HOURLY_LIMIT = 20;

export const RUN_NOW_ACTION = "pfie_run_now";

/**
 * The cron path for a manual run, or null when the job/competition pair is not allowed. `competitionKeys` is the list
 * of soccer competition keys PFIE reads.
 */
export function runNowPath(
  job: string,
  key: string,
  competitionKeys: readonly string[],
): string | null {
  if (!(RUN_NOW_JOBS as readonly string[]).includes(job)) return null;
  if (!/^[a-z0-9-]{2,40}$/.test(key) || !competitionKeys.includes(key)) return null;
  const only = encodeURIComponent(key);
  switch (job as RunNowJob) {
    case "results":
      // Same pass as the settlement watchdog (priority); force skips only the "checked a few minutes ago" wait.
      return `/api/cron/sync-results?priority=1&only=${only}&force=1`;
    case "fixtures":
      return `/api/cron/sync-fixtures?force=1&only=${only}`;
    case "standings":
    case "history":
      return (RUN_NOW_TABLE_KEYS as readonly string[]).includes(key)
        ? `/api/cron/sync-tables?job=${job}&only=${only}&max=1&force=1`
        : null;
  }
}

/** Milliseconds still to wait before this job may be run again by hand (0 when it may run now). */
export function cooldownRemainingMs(
  job: RunNowJob,
  lastRunAt: string | null,
  nowMs: number,
): number {
  if (!lastRunAt) return 0;
  const last = Date.parse(lastRunAt);
  if (Number.isNaN(last)) return 0;
  return Math.max(0, last + RUN_NOW_COOLDOWN_MIN[job] * 60_000 - nowMs);
}

/** The Parallel spend period has room left. Unknown spend (no row) does not block: the providers enforce their own caps. */
export function budgetAllowsRun(parallel: { spentUsd: number; limitUsd: number } | null): boolean {
  if (!parallel || !(parallel.limitUsd > 0)) return true;
  return parallel.spentUsd < parallel.limitUsd;
}

/** The fixture id carried by an overdue-settlement alert key ("settlement-overdue:<uuid>"). */
export function fixtureIdFromOverdueKey(key: string): string | null {
  const m =
    /^settlement-overdue:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(
      key,
    );
  return m ? m[1]!.toLowerCase() : null;
}
