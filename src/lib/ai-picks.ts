/** AI participant match picks: pure choices, so the cron stays small and testable. */
export const AI_PICK_MARKETS: Record<string, Record<string, string>> = {
  "1X2": {
    home: "The home team wins in regulation time.",
    draw: "The match ends in a draw after regulation time.",
    away: "The away team wins in regulation time.",
  },
  OU25: {
    over: "The match has at least three total goals.",
    under: "The match has zero, one, or two total goals.",
  },
  BTTS: {
    yes: "Both teams score at least one goal.",
    no: "At least one team does not score.",
  },
};
/** All 50 AI participants pick (Job 4, owner 12 Dec 2026): about 100 picks a day in 2 to 8 runs. */
export const AI_CORE_PERSONAS = 50;
export const AI_FIXTURES_PER_RUN = 12;
/**
 * Personas that share one fixture's research. Five at least, so every match an AI tipster covers has enough Match
 * result picks for the community split (owner, 24 Dec 2026: the split counts members and AI tipsters).
 */
export const AI_MIN_TAKERS = 5;
export const AI_MAX_TAKERS = 8;
/** Runs fall between 06:00 and 22:00 SAST (the last run finishes before 23:00). */
export const AI_FIRST_RUN_HOUR = 6;
export const AI_LAST_RUN_HOUR = 22;
export const AI_PICKS_PER_FIXTURE = 2;
export const AI_MIN_PROBABILITY = 0.55;
export const AI_MIN_SOURCES = 2;

/** Above this probability the estimated price (0.95 / p) falls under the board's 1.50 minimum. */
const AI_COUNTS_UP_TO = 0.95 / 1.5;

export interface AiChoice {
  market: string;
  selection: string;
  probability: number;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function sourceDomains(citations: unknown): string[] {
  if (!Array.isArray(citations)) return [];
  return [
    ...new Set(
      citations.flatMap((item) => {
        if (!isRecord(item) || typeof item["url"] !== "string") return [];
        try {
          return [new URL(item["url"]).hostname.replace(/^www\./, "").toLowerCase()];
        } catch {
          return [];
        }
      }),
    ),
  ];
}

/** Usable picks from one shared research answer (two or more sources): those that can count first, strongest first. */
export function usableChoices(result: Record<string, unknown>): AiChoice[] {
  if (sourceDomains(result["citations"]).length < AI_MIN_SOURCES) return [];
  const answers = isRecord(result["answers"]) ? result["answers"] : {};
  return Object.entries(AI_PICK_MARKETS)
    .flatMap(([market, options]) => {
      const answer = answers[market];
      if (!isRecord(answer)) return [];
      const selection = typeof answer["choice"] === "string" ? answer["choice"] : "";
      const probs = isRecord(answer["probabilities"]) ? answer["probabilities"] : {};
      const probability = probs[selection];
      if (!(selection in options) || typeof probability !== "number") return [];
      if (probability < AI_MIN_PROBABILITY) return [];
      return [{ market, selection, probability: Math.min(0.9, probability) }];
    })
    .sort(
      (a, b) =>
        Number(b.probability <= AI_COUNTS_UP_TO) - Number(a.probability <= AI_COUNTS_UP_TO) ||
        b.probability - a.probability,
    )
    .slice(0, AI_PICKS_PER_FIXTURE);
}

/**
 * Match result picks for `n` personas, shared out like the researched chances: at 50% home, 30% draw and 20% away,
 * ten personas pick 5, 3 and 2. The split then shows how close the match is instead of everyone on the favourite.
 * Empty without two sources, without a chance for all three outcomes, or when the research chose no pick.
 */
export function matchResultPicks(result: Record<string, unknown>, n: number): AiChoice[] {
  if (n <= 0 || sourceDomains(result["citations"]).length < AI_MIN_SOURCES) return [];
  const answers = isRecord(result["answers"]) ? result["answers"] : {};
  const answer = answers["1X2"];
  if (!isRecord(answer) || !isRecord(answer["probabilities"])) return [];
  if (!["home", "draw", "away"].includes(String(answer["choice"]))) return [];
  const probs = answer["probabilities"];
  const rows = ["home", "draw", "away"].map((selection) => ({
    selection,
    p: typeof probs[selection] === "number" ? probs[selection] : NaN,
  }));
  const total = rows.reduce((sum, r) => sum + r.p, 0);
  if (!(total > 0.5)) return [];
  const shares = rows.map((r) => {
    const exact = (r.p / total) * n;
    return { ...r, p: r.p / total, count: Math.floor(exact), rest: exact % 1 };
  });
  let left = n - shares.reduce((sum, r) => sum + r.count, 0);
  for (const r of [...shares].sort((a, b) => b.rest - a.rest || b.p - a.p)) {
    if (left <= 0) break;
    r.count += 1;
    left -= 1;
  }
  return shares
    .sort((a, b) => b.p - a.p)
    .flatMap((r) =>
      Array.from({ length: r.count }, () => ({
        market: "1X2",
        selection: r.selection,
        probability: Math.min(0.9, Math.max(0.05, r.p)),
      })),
    );
}

/** Which core personas take a fixture. `slot` counts fixtures across the day, so work rotates. */
export function personasFor<T>(core: T[], slot: number, takers = AI_PICKS_PER_FIXTURE): T[] {
  if (core.length === 0) return [];
  const n = Math.min(takers, core.length);
  return Array.from({ length: n }, (_, i) => core[(slot * n + i) % core.length] as T);
}

/** SAST hours of the day's pick runs, spread evenly from 06:00 to 22:00. `runs` is clamped to 2..8. */
export function pickRunHours(runs: number): number[] {
  const n = Math.max(2, Math.min(8, Math.round(Number.isFinite(runs) ? runs : 8)));
  const span = AI_LAST_RUN_HOUR - AI_FIRST_RUN_HOUR;
  return [
    ...new Set(
      Array.from({ length: n }, (_, k) => AI_FIRST_RUN_HOUR + Math.round((k * span) / (n - 1))),
    ),
  ];
}

/** Picks to aim for in this run: what is left of the daily cap, shared over this and the remaining runs. */
export function picksThisRun(
  cap: number,
  doneToday: number,
  hourSast: number,
  runs: number,
): number {
  const hours = pickRunHours(runs);
  if (!hours.includes(hourSast)) return 0;
  const left = Math.max(0, cap - doneToday);
  const remainingRuns = hours.filter((h) => h >= hourSast).length;
  return remainingRuns > 0 ? Math.ceil(left / remainingRuns) : 0;
}

/** How many personas share each researched fixture so the run reaches its target. */
export function takersPerFixture(target: number, fixtures: number): number {
  if (target <= 0 || fixtures <= 0) return 0;
  return Math.max(AI_MIN_TAKERS, Math.min(AI_MAX_TAKERS, Math.ceil(target / fixtures)));
}

/**
 * Personas for one fixture: those who follow its competition first, then the daily rotation,
 * never anyone who already has a pick on it.
 */
export function chooseTakers<T extends { key: string; competitions: string[] }>(
  personas: T[],
  competition: string,
  alreadyPicked: Set<string>,
  n: number,
  slot: number,
): T[] {
  const free = personas.filter((p) => !alreadyPicked.has(p.key));
  if (free.length === 0 || n <= 0) return [];
  const offset = (slot * n) % free.length;
  const rotated = [...free.slice(offset), ...free.slice(0, offset)];
  const fans = rotated.filter((p) => p.competitions.includes(competition));
  const rest = rotated.filter((p) => !p.competitions.includes(competition));
  return [...fans, ...rest].slice(0, n);
}
