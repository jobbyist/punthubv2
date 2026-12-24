import { crowdSplit } from "@/lib/picks";

/** A split is shown publicly only from this many Match result picks; a smaller sample says too little. */
export const MIN_PUBLIC_SPLIT_PICKS = 5;

type SplitPick = { market: string; selection: string; is_ai_participant?: boolean | null };

export interface PublicSplit {
  total: number;
  home: number;
  draw: number;
  away: number;
  /** Who the picks came from. The page always says so, because AI tipsters are run by Puntr. */
  members: number;
  ai: number;
}

/**
 * The community split counts members and Puntr's AI tipsters alike (owner, 24 Dec 2026). Returns null below the
 * minimum sample.
 */
export function communitySplit(
  picks: readonly SplitPick[],
  min: number = MIN_PUBLIC_SPLIT_PICKS,
): PublicSplit | null {
  const s = crowdSplit([...picks]);
  if (!s || s.total < min) return null;
  const ai = picks.filter((p) => p.market === "1X2" && p.is_ai_participant).length;
  return { ...s, members: s.total - ai, ai };
}
