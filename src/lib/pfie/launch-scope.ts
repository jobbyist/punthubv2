import type { CompetitionKey } from "@/lib/sports/competitions";

/**
 * The complete PFIE pre-launch allowlist. Keep every ingestion path (fixtures, results,
 * standings, history, season backfill and archive) on this single source of truth.
 */
export const PFIE_LAUNCH_KEYS = [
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
] as const satisfies readonly CompetitionKey[];

const PFIE_LAUNCH_KEY_SET: ReadonlySet<CompetitionKey> = new Set(PFIE_LAUNCH_KEYS);

/** Competitions added after launch, each read from its start time. Cups: no league table. */
export const PFIE_ADDITIONS: Partial<Record<CompetitionKey, string>> = {
  "carling-ko": "2026-12-11T00:00:00+02:00",
};

export function isPfieLaunchCompetition(key: CompetitionKey, now = Date.now()): boolean {
  const from = PFIE_ADDITIONS[key];
  return PFIE_LAUNCH_KEY_SET.has(key) || (from !== undefined && now >= Date.parse(from));
}
