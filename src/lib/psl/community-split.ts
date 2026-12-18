import { crowdSplit } from "@/lib/picks";

/** A split is shown publicly only from this many human Match result picks; a smaller sample says too little. */
export const MIN_PUBLIC_SPLIT_PICKS = 5;

export interface PublicSplit {
  total: number;
  home: number;
  draw: number;
  away: number;
}

/** Pass human picks only. Returns null below the minimum sample. */
export function communitySplit(
  picks: { market: string; selection: string }[],
  min: number = MIN_PUBLIC_SPLIT_PICKS,
): PublicSplit | null {
  const s = crowdSplit(picks);
  return s && s.total >= min ? s : null;
}
