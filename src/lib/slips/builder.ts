/** Betslip Builder: limits, input rules and checking of PUNT AI's slip analysis. Pure and tested. */
import { SELECTIONS, type SlipMarket } from "./parse";

export const BUILDER_RELEASE_AT = "2026-12-07T00:00:00+02:00";

export const BUILDER = {
  maxLegs: 10,
  perMinute: 2,
  /** Successful analyses in 24 hours on Pay-As-You-Go. */
  paygPerDay: 10,
  proPerDay: 2,
  proPerMonth: 30,
  /** Attempts in 24 hours, failed ones included. */
  attemptsPerDay: 20,
  /** Mirrors credit_prices.betslip_analysis. */
  credits: 4,
  cacheMinutes: 30,
} as const;

export const builderReleased = (now: number) => now >= Date.parse(BUILDER_RELEASE_AT);

/** Which cost line a Betslip Builder prompt shows, from the member's own plan and balance. */
export const builderPromptKey = (
  placement: string,
  signals: { pro: boolean; balance: number } | null,
): "pro" | "credits" | "general" => {
  if (signals?.pro) return "pro";
  if (signals && signals.balance >= BUILDER.credits && placement !== "slips") return "credits";
  return "general";
};

export type BuilderLeg = { fixtureId: string; market: SlipMarket; selection: string };

export type Confidence = "low" | "medium" | "high";

export type SlipAnalysis = {
  summary: string;
  legs: { fixtureId: string; confidence: Confidence; note: string }[];
  correlation: string;
  risks: string[];
  sources: { title: string; url: string; domain: string }[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One pick per match, 1 to 10 matches, supported markets only. Null when anything is off. */
export function readLegs(input: unknown): BuilderLeg[] | null {
  if (!Array.isArray(input) || !input.length || input.length > BUILDER.maxLegs) return null;
  const legs: BuilderLeg[] = [];
  for (const raw of input) {
    const o = (raw ?? {}) as Record<string, unknown>;
    const fixtureId = String(o["fixtureId"] ?? "");
    const market = String(o["market"] ?? "") as SlipMarket;
    const selection = String(o["selection"] ?? "");
    if (!UUID.test(fixtureId) || !SELECTIONS[market]?.includes(selection)) return null;
    if (legs.some((l) => l.fixtureId === fixtureId)) return null;
    legs.push({ fixtureId, market, selection });
  }
  return legs;
}

/** The same picks in any order share one key. */
export const slipKey = (legs: BuilderLeg[]) =>
  legs
    .map((l) => `${l.fixtureId}:${l.market}:${l.selection}`)
    .sort()
    .join("|");

/** Wording Puntr never shows: it implies certainty or profit. */
const FORBIDDEN =
  /\b(guaranteed?|sure (?:thing|bet|win)|value bets?|banker|can'?t lose|win money|earn more|free money|stake\s+r?\d)/i;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Accepts a model reply only if it covers every pick and stays within Puntr's wording rules. Null means the
 * analysis failed, and a failed analysis is never charged.
 */
export function readAnalysis(
  raw: string,
  legs: BuilderLeg[],
): Omit<SlipAnalysis, "sources"> | null {
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(
      raw
        .replace(/^\s*```(?:json)?\s*/i, "")
        .replace(/\s*```\s*$/, "")
        .trim(),
    ) as Record<string, unknown>;
  } catch {
    return null;
  }
  const rows = Array.isArray(o?.["legs"]) ? (o["legs"] as Record<string, unknown>[]) : [];
  const out: SlipAnalysis["legs"] = [];
  for (const [i, leg] of legs.entries()) {
    const row = rows.find((r) => Number(r?.["number"]) === i + 1);
    const confidence = String(row?.["confidence"] ?? "").toLowerCase();
    const note = text(row?.["note"], 400);
    if (!note || !["low", "medium", "high"].includes(confidence)) return null;
    out.push({ fixtureId: leg.fixtureId, confidence: confidence as Confidence, note });
  }
  const summary = text(o["summary"], 700);
  const correlation = text(o["correlation"], 500);
  const risks = (Array.isArray(o["risks"]) ? o["risks"] : [])
    .map((r) => text(r, 240))
    .filter(Boolean)
    .slice(0, 5);
  if (!summary || !correlation) return null;
  if (FORBIDDEN.test([summary, correlation, ...risks, ...out.map((l) => l.note)].join(" ")))
    return null;
  return { summary, legs: out, correlation, risks };
}
