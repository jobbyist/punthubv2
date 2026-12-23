/** Labels for the points history. Every ledger kind and earning rule must have copy (see points-history.test.ts). */

/** `kind` values allowed by the check constraint on public.puntpoints_ledger. */
export const LEDGER_KINDS = [
  "award",
  "spend",
  "refund",
  "adjust",
  "reversal",
  "transfer_in",
  "transfer_out",
  "duel_stake",
  "duel_payout",
  "duel_refund",
  "tipster_hold",
  "tipster_earning",
  "tipster_refund",
] as const;

/** `code` values in public.point_rules, plus "quest" (its own title is stored in `reason`). */
export const LEDGER_RULES = [
  "confirm_email",
  "first_pick",
  "pick_locked",
  "pick_settled",
  "pick_upset_bonus",
  "streak_3",
  "streak_5",
  "streak_10",
  "referral_referred",
  "referral_referrer",
  "referral_milestone",
  "quest",
  "league_active",
  "league_week_win",
  "weekly_top_1",
  "weekly_top_2",
  "weekly_top_3",
  "weekly_top_10",
  "weekly_top_streak",
] as const;

const has = (list: readonly string[], value: string | null): value is string =>
  value !== null && list.includes(value);

/** The translation key for an entry; anything unknown gets the plain "points earned" or "points used" label. */
export function historyLabelKey(entry: {
  kind: string;
  rule_code: string | null;
  points: number;
}): string {
  // A clawback keeps the rule of the award it reverses, so its kind is checked first.
  if (entry.kind === "reversal") return "history.kind.reversal";
  if (has(LEDGER_RULES, entry.rule_code)) return `history.rule.${entry.rule_code}`;
  if (has(LEDGER_KINDS, entry.kind)) return `history.kind.${entry.kind}`;
  return entry.points < 0 ? "history.used" : "history.kind.award";
}
