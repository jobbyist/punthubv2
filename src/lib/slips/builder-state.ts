/** The slip being built, kept on this device so it survives a reload or signing in. Pure helpers, tested. */
import type { UpcomingFixture } from "@/lib/fixtures";
import { priceOf, type FixturePriceBoard } from "@/lib/odds/prices";

import { BUILDER, type BuilderLeg } from "./builder";
import { SELECTIONS, type SlipDraft, type SlipMarket } from "./parse";

export const BETSLIP_STORAGE_KEY = "puntr:betslip";
export const BUILDER_MARKETS = [
  "1X2",
  "OU25",
  "BTTS",
  "DC",
] as const satisfies readonly SlipMarket[];

/** A pick plus what is needed to show it without loading the match again. No personal data. */
export type SlipPick = BuilderLeg & {
  home: string;
  away: string;
  competition: string;
  kickoffAt: string;
};

export const toPick = (
  f: Pick<UpcomingFixture, "id" | "home" | "away" | "competition" | "kickoff_at">,
  market: SlipMarket,
  selection: string,
): SlipPick => ({
  fixtureId: f.id,
  market,
  selection,
  home: f.home,
  away: f.away,
  competition: f.competition,
  kickoffAt: f.kickoff_at,
});

/** One pick per match. Tapping the same pick removes it; past the limit the slip is unchanged. */
export function togglePick(picks: readonly SlipPick[], next: SlipPick): SlipPick[] {
  const at = picks.findIndex((p) => p.fixtureId === next.fixtureId);
  if (at < 0) return picks.length >= BUILDER.maxLegs ? [...picks] : [...picks, next];
  const same = picks[at]!.market === next.market && picks[at]!.selection === next.selection;
  return same ? picks.filter((_, i) => i !== at) : picks.map((p, i) => (i === at ? next : p));
}

/** Reads a stored slip: drops anything malformed and every match that has kicked off. */
export function readPicks(raw: string | null, now: number): SlipPick[] {
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    const out: SlipPick[] = [];
    for (const item of list as Partial<SlipPick>[]) {
      const ok =
        typeof item?.fixtureId === "string" &&
        typeof item.home === "string" &&
        typeof item.away === "string" &&
        typeof item.competition === "string" &&
        typeof item.kickoffAt === "string" &&
        Date.parse(item.kickoffAt) > now &&
        SELECTIONS[item.market as SlipMarket]?.includes(String(item.selection));
      if (ok && !out.some((p) => p.fixtureId === item.fixtureId)) out.push(item as SlipPick);
    }
    return out.slice(0, BUILDER.maxLegs);
  } catch {
    return [];
  }
}

type Boards = Record<string, FixturePriceBoard> | null;

/** Puntr's current odds for a pick, the same number the database records when it is locked. */
export const oddsOf = (boards: Boards, p: BuilderLeg): number | null =>
  priceOf(boards?.[p.fixtureId], p.market, p.selection);

/**
 * How the slip adds up. The picks are on different matches, so odds and chances multiply. Puntr's odds carry no
 * margin, which makes the chance simply one divided by the odds. Null until every pick has odds.
 */
export function slipTotal(
  picks: readonly BuilderLeg[],
  boards: Boards,
): { odds: number; chance: number } | null {
  if (!picks.length) return null;
  let odds = 1;
  for (const p of picks) {
    const own = oddsOf(boards, p);
    if (own === null) return null;
    odds *= own;
  }
  return { odds: Math.round(odds * 100) / 100, chance: 1 / odds };
}

/** The slip in the shape "My betslips" stores. Unpriced picks keep empty odds, never a made-up number. */
export function toSlipDraft(
  picks: readonly SlipPick[],
  boards: Boards,
): SlipDraft {
  return {
    bookmaker: null,
    betType: picks.length > 1 ? "multi" : "single",
    stake: null,
    totalOdds: slipTotal(picks, boards)?.odds ?? null,
    potentialReturn: null,
    legs: picks.map((p) => ({
      home: p.home,
      away: p.away,
      competition: p.competition,
      market: p.market,
      selection: p.selection,
      odds: oddsOf(boards, p),
      fixtureId: p.fixtureId,
    })),
  };
}
