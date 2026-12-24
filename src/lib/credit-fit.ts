/** Which way of paying suits a member who researches this many matches a week: one answer and one write-up each. */
import { PACKS } from "@/lib/economics";
import { PRO_CREDITS } from "@/lib/plan-catalog";
import { PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";

export const FIT_MATCHES = [1, 3, 6, 9] as const;
const WEEKS_PER_MONTH = 52 / 12;

export type CreditFit = {
  /** Credits a month. */
  need: number;
  pack: (typeof PACKS)[number] | null;
  /** How long the pack lasts, in whole weeks. */
  weeks: number;
  /** The same credits bought in the cheapest pack, in rand: shown so the comparison is honest either way. */
  inPacks: number;
  /** The Pro allowance covers all of it. */
  covered: boolean;
};

export function creditFit(matches: number): CreditFit {
  const need = Math.round(matches * PUNT_AI_LIVE_CREDIT_COST * 2 * WEEKS_PER_MONTH);
  const rate = Math.min(...PACKS.map((p) => p.price / p.credits));
  const pack = PACKS.slice(0, 2).find((p) => p.credits >= need) ?? null;
  return {
    need,
    pack,
    weeks: pack ? Math.floor((pack.credits / need) * WEEKS_PER_MONTH) : 0,
    inPacks: Math.round(need * rate),
    covered: need <= PRO_CREDITS,
  };
}
