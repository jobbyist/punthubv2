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
/** A small core group posts, so some can reach the 10 settled picks a week the board needs. */
export const AI_CORE_PERSONAS = 6;
export const AI_FIXTURES_PER_RUN = 3;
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

/** Which core personas take a fixture. `slot` counts fixtures across the day, so work rotates. */
export function personasFor<T>(core: T[], slot: number): T[] {
  if (core.length === 0) return [];
  const n = Math.min(AI_PICKS_PER_FIXTURE, core.length);
  return Array.from({ length: n }, (_, i) => core[(slot * n + i) % core.length] as T);
}
