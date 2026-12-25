import type { CompetitionKey } from "@/lib/sports/competitions";

/**
 * The ten launch competitions. Standings, history, season backfill and archive run for these only; fixtures and
 * results run for the wider ingestion list below.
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

/**
 * Fixtures and results beyond the launch ten (owner, 5 December 2026: members should be able to pick across as
 * many fixtures as possible). No league tables or history jobs are added for these.
 */
export const PFIE_EXTRA_INGEST_KEYS = [
  "carling-ko",
  "uel",
  "facup",
  "eflcup",
  "eredivisie",
  "primeira",
  "saudi-pro",
  "nedbank",
  "sa-championship",
  "caf-cl",
  "afcon",
  "bafana-friendlies",
  // Owner (19 Dec 2026): more leagues popular in South Africa, read mainly from ESPN's free feed.
  "scottish-prem",
  "super-lig",
  "belgian-pro",
  "copa-del-rey",
  "coppa-italia",
  "dfb-pokal",
  "coupe-de-france",
] as const satisfies readonly CompetitionKey[];

export function isPfieIngestCompetition(key: CompetitionKey): boolean {
  return (
    PFIE_LAUNCH_KEY_SET.has(key) ||
    (PFIE_EXTRA_INGEST_KEYS as readonly CompetitionKey[]).includes(key)
  );
}
