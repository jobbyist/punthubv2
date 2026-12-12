import type { CompetitionKey } from "@/lib/sports/competitions";
import type { FixtureStatus } from "@/lib/sports/types";

export type SourceTier = "official" | "trusted" | "other";

export interface PfieSource {
  index: number;
  url: string;
  domain: string;
  tier: SourceTier;
  text: string;
  /** Search result publication date, when supplied by Parallel. */
  publishedAt?: string | null;
  /** Time this source page was fetched for the current PFIE run. */
  retrievedAt?: string;
  /** Search excerpt or freshly fetched full page. */
  via?: "search" | "extract" | "api";
}

/** What the model says one page states about one match. Untrusted until validated. */
export interface RawObservation {
  source: number;
  home: string;
  away: string;
  date: string;
  time: string | null;
  tz: string | null;
  status: FixtureStatus;
  homeScore: number | null;
  awayScore: number | null;
  quote: string;
}

export interface Observation extends RawObservation {
  domain: string;
  tier: SourceTier;
  /** UTC kick-off, when the page gave a time and its zone is known. */
  kickoffUtc: string | null;
  /**
   * When the page gave a time but no zone (and the site's zone is not known): the instants that time would be in
   * each plausible zone. Never used on its own; it can only confirm a time another site states with a zone.
   */
  kickoffCandidates?: string[];
  /**
   * Set when `kickoffUtc` comes from a zone inferred from the site (national outlet, official site in the league's
   * home zone) rather than printed. Needs a second independent site to agree; see corroborate.ts.
   */
  kickoffInferred?: true;
  /**
   * Set only when a structured scoreboard feed (not a page read by the model) prints this exact final, checked in
   * code line by line. Such a final may settle on its own when no official or trusted source contradicts it.
   */
  feedFinal?: true;
}

export interface Rejected {
  raw: RawObservation;
  reason: string;
}

export interface KnownFixture {
  providerRef: string;
  home: string;
  away: string;
  kickoffAt: string;
  status: FixtureStatus;
}

export type Verdict = "verified" | "single_source" | "disputed";

export interface Decision {
  home: string;
  away: string;
  providerRef: string | null;
  kickoffAt: string | null;
  kickoffVerdict: Verdict;
  status: FixtureStatus;
  statusVerdict: Verdict;
  homeScore: number | null;
  awayScore: number | null;
  /** True when this decision may be written to public.fixtures. */
  publish: boolean;
  reason: string;
  sources: string[];
}

export interface PfieStore {
  knownFixtures(competition: string, from: Date, to: Date): Promise<KnownFixture[]>;
  lastRunAt(competition: CompetitionKey, kind: "fixtures" | "results"): Promise<Date | null>;
  recordRun(run: {
    jobRunId: string;
    competition: CompetitionKey;
    kind: "fixtures" | "results" | "standings" | "history" | "season" | "archive";
    ok: boolean;
    error?: string;
    model?: string;
    sources: PfieSource[];
    accepted: Observation[];
    rejected: Rejected[];
    decisions: Decision[];
  }): Promise<void>;
  countUsage(provider: string, outcome: "ok" | "error"): Promise<void>;
  usageToday(): Promise<Record<string, number>>;
}
