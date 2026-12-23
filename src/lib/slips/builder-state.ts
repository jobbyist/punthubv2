/** The slip being built, kept on this device so it survives a reload or signing in. Pure helpers, tested. */
import type { UpcomingFixture } from "@/lib/fixtures";
import type { FixtureOdds, Price } from "@/lib/odds/fair";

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

export const priceOf = (odds: FixtureOdds | undefined, p: BuilderLeg): Price | null =>
  odds?.markets[p.market]?.prices[p.selection] ?? null;

/** The slip in the shape "My betslips" stores. Unpriced picks keep empty odds, never a made-up number. */
export function toSlipDraft(
  picks: readonly SlipPick[],
  price: (p: SlipPick) => Price | null,
  total: number | null,
): SlipDraft {
  return {
    bookmaker: null,
    betType: picks.length > 1 ? "multi" : "single",
    stake: null,
    totalOdds: total,
    potentialReturn: null,
    legs: picks.map((p) => ({
      home: p.home,
      away: p.away,
      competition: p.competition,
      market: p.market,
      selection: p.selection,
      odds: price(p)?.odds ?? null,
      fixtureId: p.fixtureId,
    })),
  };
}
