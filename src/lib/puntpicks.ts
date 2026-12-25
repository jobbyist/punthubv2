/**
 * PuntPicks (owner-approved name, 13 Dec 2026): PUNT AI drafts picks, the member reviews and locks each one.
 * Pure rules, shared by the server functions and the screens. Nothing is placed without the member's own tap:
 * locking goes through the normal create_prediction path (same checks, kick-off cut-off and pick log).
 *
 * Prices are never written here. They live in credit_prices (features `puntpicks_quick`, `puntpicks_deep`) and reach
 * the screens through the quote the server returns.
 */
import type { Read } from "@/lib/match/model";

/** One exported list for every key built from a template (CLAUDE.md language rule 3). */
export const PUNTPICKS_TIERS = ["quick", "deep"] as const;
export type PuntPicksTier = (typeof PUNTPICKS_TIERS)[number];
export const PUNTPICKS_MODES = ["selected", "top5", "surprise"] as const;
export type PuntPicksMode = (typeof PUNTPICKS_MODES)[number];
export const PUNTPICKS_REASONING_CODES = ["model", "research", "agree", "disagree"] as const;
export type PuntPicksReasoningCode = (typeof PUNTPICKS_REASONING_CODES)[number];
/** Every reason a member cannot start, or a run delivers nothing. Each has copy under puntpicks:error. */
export const PUNTPICKS_ERRORS = [
  "switched_off",
  "unavailable",
  "age_not_attested",
  "account_restricted",
  "no_fixtures",
  "no_drafts",
  "daily_limit",
  "insufficient_credits",
  "fair_use_reached",
  "no_price",
  "kickoff_passed",
  "duplicate",
  "not_available",
  "not_signed_in",
] as const;
export type PuntPicksError = (typeof PUNTPICKS_ERRORS)[number];

export const PUNTPICKS_FEATURE: Record<PuntPicksTier, string> = {
  quick: "puntpicks_quick",
  deep: "puntpicks_deep",
};

/** Defaults used only when the app_settings rows are missing; the admin switch and caps live in app_settings. */
export const PUNTPICKS_DEFAULTS = {
  maxFixturesPerRun: 5,
  dailyFixturesPerMember: 10,
  dailyDeepResearches: 12,
} as const;
export const PUNTPICKS_SETTING_KEYS = {
  enabled: "puntpicks_enabled",
  maxFixturesPerRun: "puntpicks_max_fixtures_per_run",
  dailyFixturesPerMember: "puntpicks_daily_fixtures_per_member",
  dailyDeepResearches: "puntpicks_daily_deep_researches",
} as const;

/** A draft is only offered this long before kick-off, so a member is never rushed. */
export const PUNTPICKS_MIN_MINUTES_BEFORE_KICKOFF = 10;
/** Shared research stays fresh this long, and never past kick-off. */
export const PUNTPICKS_RESEARCH_TTL_MS = 24 * 3_600_000;
/** Research needs at least this many independent source domains to count. */
export const PUNTPICKS_MIN_SOURCES = 2;

export function settingNumber(raw: unknown, fallback: number, max = 1000): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : fallback;
}

/** Surprise me is algorithm only: it never makes a Parallel call, so it is always the Quick tier. */
export function effectiveTier(mode: PuntPicksMode, tier: PuntPicksTier): PuntPicksTier {
  return mode === "surprise" ? "quick" : tier;
}

export interface EligibilityInput {
  enabled: boolean;
  isAdmin: boolean;
  banned: boolean;
  aiParticipant: boolean;
  attested18: boolean;
  restricted: boolean;
  paused: boolean;
  launched: boolean;
}

/** Hidden or blocked for anyone under 18 (not attested), on a break, self-excluded, paused or banned. */
export function puntPicksEligibility(
  i: EligibilityInput,
): { ok: true } | { ok: false; code: PuntPicksError } {
  if (!i.launched || i.banned || i.aiParticipant) return { ok: false, code: "unavailable" };
  if (!i.enabled && !i.isAdmin) return { ok: false, code: "switched_off" };
  if (!i.attested18) return { ok: false, code: "age_not_attested" };
  if (i.restricted || i.paused) return { ok: false, code: "account_restricted" };
  return { ok: true };
}

/** How many fixtures this run may draft: the smallest of what was asked, the per-run limit and what is left today. */
export function allowedFixtureCount(input: {
  requested: number;
  maxPerRun: number;
  usedToday: number;
  dailyCap: number;
}): number {
  return Math.max(0, Math.min(input.requested, input.maxPerRun, input.dailyCap - input.usedToday));
}

export interface Quote {
  perFixture: number;
  fixtures: number;
  total: number;
}
export function quoteFor(perFixture: number, fixtures: number): Quote {
  return { perFixture, fixtures, total: perFixture * fixtures };
}

/** A pre-kick-off fixture the member has not picked yet. */
export function draftableFixture(
  f: { kickoff_at: string; status: string; sport: string },
  now: Date,
): boolean {
  return (
    f.sport === "soccer" &&
    f.status === "scheduled" &&
    Date.parse(f.kickoff_at) - now.getTime() > PUNTPICKS_MIN_MINUTES_BEFORE_KICKOFF * 60_000
  );
}

/** Deterministic shuffle (mulberry32), so Surprise me is testable. */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** The 1 to 5 confidence the pick form takes, from a 0 to 100 reading. */
export function confidenceStars(score: number): number {
  return Math.min(5, Math.max(1, Math.ceil(score / 20)));
}

export interface ResearchSignal {
  lean: "home" | "draw" | "away" | "none";
  strength: number;
  summary: string;
  sources: { title: string; url: string; domain?: string }[];
}
export interface ModelSignal {
  read: Read;
  confidence: number;
  home: { played: number; scored: number; conceded: number };
  away: { played: number; scored: number; conceded: number };
}
export interface DraftFacts {
  modelRead?: string;
  modelConfidence?: number;
  researchLean?: string;
  researchStrength?: number;
  homePlayed?: number;
  awayPlayed?: number;
  homeScored?: number;
  homeConceded?: number;
  awayScored?: number;
  awayConceded?: number;
}
export interface Draft {
  selection: "home" | "draw" | "away";
  confidence: number;
  reasoningCode: PuntPicksReasoningCode;
  facts: DraftFacts;
  summary: string | null;
  sources: ResearchSignal["sources"];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Domains that make research count: at least PUNTPICKS_MIN_SOURCES distinct hosts. */
export function sourceDomainCount(sources: ResearchSignal["sources"]): number {
  const hosts = new Set<string>();
  for (const s of sources) {
    try {
      hosts.add(new URL(s.url).hostname.replace(/^www\./, "").toLowerCase());
    } catch {
      /* not a link */
    }
  }
  return hosts.size;
}

export function usableResearch(r: ResearchSignal | null): ResearchSignal | null {
  if (!r || r.lean === "none") return null;
  return sourceDomainCount(r.sources) >= PUNTPICKS_MIN_SOURCES ? r : null;
}

/**
 * The draft pick for one fixture, or null when nothing reliable points either way (then the member is not charged).
 * Quick leans on the algorithmic read and uses research only when it is already cached; Deep leads with its own
 * research and falls back to the algorithmic read. When the two disagree the draft says so and its confidence drops.
 * This is Puntr's read of recorded results and cited research. It is not a tip and carries no stake or price advice.
 */
export function buildDraft(input: {
  tier: PuntPicksTier;
  model: ModelSignal | null;
  research: ResearchSignal | null;
}): Draft | null {
  const model = input.model && input.model.read !== "even" ? input.model : null;
  const research = usableResearch(input.research);
  const modelSide =
    model && model.read !== "even" ? (model.read as "home" | "draw" | "away") : null;
  const researchSide = research ? (research.lean as "home" | "draw" | "away") : null;
  const facts: DraftFacts = {
    ...(input.model
      ? {
          modelRead: input.model.read,
          modelConfidence: input.model.confidence,
          homePlayed: input.model.home.played,
          awayPlayed: input.model.away.played,
          homeScored: round1(input.model.home.scored),
          homeConceded: round1(input.model.home.conceded),
          awayScored: round1(input.model.away.scored),
          awayConceded: round1(input.model.away.conceded),
        }
      : {}),
    ...(research ? { researchLean: research.lean, researchStrength: research.strength } : {}),
  };
  const common = {
    facts,
    summary: research?.summary ?? null,
    sources: research?.sources ?? [],
  };
  if (!modelSide && !researchSide) return null;
  if (modelSide && researchSide) {
    if (modelSide === researchSide) {
      const score = Math.min(100, Math.round((model!.confidence + research!.strength) / 2) + 10);
      return {
        selection: modelSide,
        confidence: confidenceStars(score),
        reasoningCode: "agree",
        ...common,
      };
    }
    const lead = input.tier === "deep" ? researchSide : modelSide;
    const score = Math.round(Math.min(model!.confidence, research!.strength) * 0.6);
    return {
      selection: lead,
      confidence: confidenceStars(score),
      reasoningCode: "disagree",
      ...common,
    };
  }
  if (researchSide && input.tier === "deep") {
    return {
      selection: researchSide,
      confidence: confidenceStars(research!.strength),
      reasoningCode: "research",
      ...common,
    };
  }
  if (modelSide) {
    return {
      selection: modelSide,
      confidence: confidenceStars(model!.confidence),
      reasoningCode: "model",
      ...common,
    };
  }
  // Quick follows the algorithmic read: with no model signal it drafts nothing (research alone is Deep's job).
  if (input.tier !== "deep") return null;
  return {
    selection: researchSide!,
    confidence: confidenceStars(research!.strength),
    reasoningCode: "research",
    ...common,
  };
}

/** Maps what the server or database returns to a puntpicks:error key. */
export function puntPicksErrorKey(message: string | null | undefined): PuntPicksError {
  const m = message ?? "";
  if (m.includes("insufficient_credits")) return "insufficient_credits";
  if (m.includes("fair_use_reached")) return "fair_use_reached";
  if (m.includes("age_not_attested")) return "age_not_attested";
  if (/kickoff_passed|fixture_not_open/.test(m)) return "kickoff_passed";
  if (/duplicate key|predictions_user_id_fixture_id_market_key/.test(m)) return "duplicate";
  if (m.includes("not_available")) return "not_available";
  return "unavailable";
}

/** Schema for the Parallel Task (core) run. Teams, competition and date only: never member data. */
export const PUNTPICKS_RESEARCH_SCHEMA = {
  type: "object",
  properties: {
    lean: {
      type: "string",
      enum: ["home", "draw", "away", "none"],
      description:
        "Which 90-minute result the cited evidence points to most strongly, or none if the evidence is mixed.",
    },
    strength: {
      type: "integer",
      description: "0 to 100: how strongly the cited evidence points that way. Not a probability.",
    },
    summary: {
      type: "string",
      description:
        "Two short sentences on recent form, confirmed team news and absences, with no betting advice.",
    },
  },
  required: ["lean", "strength", "summary"],
  additionalProperties: false,
} as const;

export function researchInput(f: {
  home: string;
  away: string;
  competition: string;
  kickoff_at: string;
}): string {
  const day = f.kickoff_at.slice(0, 10);
  return `Football match, ${f.competition}, ${day}: ${f.home} (home) v ${f.away} (away). Using at least two independent, current sources, assess recent form, confirmed team news and absences, and head-to-head. Say which 90-minute result the evidence points to, if any. No betting advice, odds or stakes.`;
}

/** Defensive parse of a Task result into a signal; anything off becomes "none". */
export function parseResearch(
  content: unknown,
  sources: ResearchSignal["sources"],
): ResearchSignal {
  const c = (typeof content === "object" && content !== null ? content : {}) as Record<
    string,
    unknown
  >;
  const lean =
    c["lean"] === "home" || c["lean"] === "draw" || c["lean"] === "away" ? c["lean"] : "none";
  const strength = Math.min(100, Math.max(0, Math.round(Number(c["strength"]) || 0)));
  const summary =
    typeof c["summary"] === "string" ? c["summary"].replace(/\s+/g, " ").trim().slice(0, 400) : "";
  return { lean: summary ? lean : "none", strength, summary, sources: sources.slice(0, 5) };
}

/** Where the entry point can sit. One list, so every `prompt.<placement>` key has copy (see puntpicks.test.ts). */
export const PUNTPICKS_PLACEMENTS = ["match", "discover", "after_pick", "punt_ai"] as const;
export type PuntPicksPlacement = (typeof PUNTPICKS_PLACEMENTS)[number];

/** PuntPicks carries a "New" tag until this date (owner launch, 13 Dec 2026), then the tag disappears on its own. */
export const PUNTPICKS_NEW_UNTIL = Date.parse("2027-02-01T00:00:00+02:00");
export function puntPicksIsNew(now = Date.now()): boolean {
  return now < PUNTPICKS_NEW_UNTIL;
}
