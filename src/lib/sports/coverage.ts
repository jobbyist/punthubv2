/**
 * Football coverage registry: the single place that says which competitions Puntr covers and in which phase.
 * The soccer page, the team directory and any coverage copy read from here, so a league added to PFIE (an entry in
 * `competitions.ts` plus `PFIE_SOURCES`) shows up everywhere once it is given a phase below. A test keeps this list
 * aligned with `PFIE_SOURCES` and the launch standings set.
 *
 * Phases (owner decision 27 Nov 2026, PFIE v2.1 section 3):
 *  - launch: the ten launch leagues. Fixtures, verified results and (for league formats) a verified table.
 *  - post-launch: PFIE already reads them, but they are not part of the launch promise yet.
 *  - planned: in the registry only; no PFIE sources yet, so nothing is fetched.
 */
import { isPfieLaunchCompetition, PFIE_ADDITIONS } from "@/lib/pfie/launch-scope";
import { competitionMeta, type CompetitionRegion } from "@/lib/match/competition-meta";
import { STANDINGS_COMPETITIONS, STANDINGS_LAUNCH_KEYS } from "@/lib/pfie/standings";
import { MARKETS_BY_SPORT, type Market } from "@/lib/picks";
import { competitions, type CompetitionKey } from "@/lib/sports/competitions";

export type CoveragePhase = "launch" | "post-launch" | "planned";

export const COVERAGE_PHASES: readonly CoveragePhase[] = ["launch", "post-launch", "planned"];

/** Every football competition in `competitions.ts`, in display order within each phase. */
export const SOCCER_PHASE: Readonly<Partial<Record<CompetitionKey, CoveragePhase>>> = {
  // Launch 10, in the agreed priority order (same order as STANDINGS_LAUNCH_KEYS).
  psl: "launch",
  // Cup added on 11 December 2026 (owner, 5 Dec); hidden until then.
  "carling-ko": "launch",
  epl: "launch",
  championship: "launch",
  laliga: "launch",
  ucl: "launch",
  uecl: "launch",
  bundesliga: "launch",
  seriea: "launch",
  ligue1: "launch",
  "caf-cc": "launch",
  // Post-launch 9 (owner, 27 Nov), plus Nedbank Cup and CAF Champions League, which PFIE already reads
  // (PFIE v2.1 recommendation D9: label them post-launch).
  facup: "post-launch",
  eredivisie: "post-launch",
  "sa-championship": "post-launch",
  "bafana-friendlies": "post-launch",
  afcon: "post-launch",
  "saudi-pro": "post-launch",
  primeira: "post-launch",
  uel: "post-launch",
  eflcup: "post-launch",
  nedbank: "post-launch",
  "caf-cl": "post-launch",
  // Added 19 Dec 2026 (owner: more leagues by popularity in South Africa).
  "scottish-prem": "post-launch",
  "super-lig": "post-launch",
  "belgian-pro": "post-launch",
  "copa-del-rey": "post-launch",
  "coppa-italia": "post-launch",
  "dfb-pokal": "post-launch",
  "coupe-de-france": "post-launch",
  // Registry only, no PFIE sources yet.
  mtn8: "planned",
  "wcq-caf": "planned",
};

export interface CoverageCompetition {
  key: CompetitionKey;
  name: string;
  short: string;
  region: CompetitionRegion;
  phase: CoveragePhase;
  /** PFIE reads fixtures and results for it. */
  fixtures: boolean;
  /** A league table is built and verified for it. */
  table: boolean;
  /** Teams in the league format, when known (a table competition). */
  teams: number | null;
  /** Added recently (see COMPETITION_ADDED_ON): shown with a "New" label across the platform. */
  isNew: boolean;
}

/**
 * When a competition joined Puntr after launch. Every surface that lists leagues (soccer page, About, onboarding,
 * fixtures, Matchday Hub) reads `isNewCompetition` from here, so a league added later only needs a line below.
 */
export const COMPETITION_ADDED_ON: Readonly<Partial<Record<CompetitionKey, string>>> = {
  // Owner (19 Dec 2026): more leagues by popularity in South Africa.
  "scottish-prem": "2026-12-19",
  "super-lig": "2026-12-19",
  "belgian-pro": "2026-12-19",
  "copa-del-rey": "2026-12-19",
  "coppa-italia": "2026-12-19",
  "dfb-pokal": "2026-12-19",
  "coupe-de-france": "2026-12-19",
};

/** How long a competition keeps its "New" label after it was added. */
export const NEW_COMPETITION_DAYS = 30;

/** True for the first NEW_COMPETITION_DAYS after a competition was added (SAST dates). */
export function isNewCompetition(key: string | null | undefined, now = Date.now()): boolean {
  const added = key ? COMPETITION_ADDED_ON[key as CompetitionKey] : undefined;
  if (!added) return false;
  const from = Date.parse(`${added}T00:00:00+02:00`);
  return now >= from && now < from + NEW_COMPETITION_DAYS * 86_400_000;
}

/** The football coverage list, phase by phase, built from the registries above. */
export function soccerCoverage(now = Date.now()): CoverageCompetition[] {
  const order = new Map(COVERAGE_PHASES.map((p, i) => [p, i]));
  const keys = Object.keys(SOCCER_PHASE) as CompetitionKey[];
  return competitions
    .filter(
      (c) =>
        c.sport === "soccer" &&
        SOCCER_PHASE[c.key] &&
        (!PFIE_ADDITIONS[c.key] || isPfieLaunchCompetition(c.key, now)),
    )
    .map((c) => {
      const meta = competitionMeta(c.name);
      const standings = STANDINGS_COMPETITIONS[c.key];
      return {
        key: c.key,
        name: c.name,
        short: meta.short,
        region: meta.region,
        phase: SOCCER_PHASE[c.key]!,
        // PFIE reads every launch and post-launch competition (a test keeps this equal to PFIE_SOURCES).
        fixtures: SOCCER_PHASE[c.key] !== "planned",
        table: Boolean(standings),
        teams: standings && !standings.groups ? standings.teams : null,
        isNew: isNewCompetition(c.key, now),
      };
    })
    .sort(
      (a, b) =>
        order.get(a.phase)! - order.get(b.phase)! || keys.indexOf(a.key) - keys.indexOf(b.key),
    );
}

export const LAUNCH_COMPETITION_KEYS: readonly CompetitionKey[] = STANDINGS_LAUNCH_KEYS;

/** Competition keys in a phase. */
export function competitionsIn(phase: CoveragePhase, now = Date.now()): CompetitionKey[] {
  return soccerCoverage(now)
    .filter((c) => c.phase === phase)
    .map((c) => c.key);
}

/**
 * Every football competition members can pick on today (launch plus added since launch), launch ones first. This is
 * the one list to use wherever members choose or browse leagues; "planned" ones are left out because nothing is
 * fetched for them yet.
 */
export function coveredSoccerCompetitions(now = Date.now()): CoverageCompetition[] {
  return soccerCoverage(now).filter((c) => c.phase !== "planned");
}

/** True when a stored competition name is a covered football competition (launch or added since). */
export function isCoveredCompetition(name: string, now = Date.now()): boolean {
  const key = coverageKeyFor(name);
  return key !== null && coveredSoccerCompetitions(now).some((c) => c.key === key);
}

/** Markets members can predict in football (the database enforces the same list). */
export function soccerMarkets(): Market[] {
  return [...MARKETS_BY_SPORT.soccer];
}

/** Competition key for a stored competition name, or null when it is not a covered football competition. */
export function coverageKeyFor(name: string): CompetitionKey | null {
  const c = competitions.find((x) => x.name === name && x.sport === "soccer");
  return c && SOCCER_PHASE[c.key] ? c.key : null;
}
