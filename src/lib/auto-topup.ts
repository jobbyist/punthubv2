/** Auto top-up (A6): the choices a member can make, and why it can be paused. One place for the page, server and tests. */
export const AUTO_TOPUP_PACKS = ["starter", "matchday", "season"] as const;
export type AutoTopupPack = (typeof AUTO_TOPUP_PACKS)[number];
/** Top up when the credit balance falls below this many credits. */
export const AUTO_TOPUP_THRESHOLDS = [5, 10, 20] as const;
/** Monthly cap on automatic charges, in rand. */
export const AUTO_TOPUP_CAPS_RAND = [50, 100, 250, 500] as const;
/** Pause reasons the page explains (keys `autoTopup.pause.<reason>` in the wallet namespace). */
export const AUTO_TOPUP_PAUSE_REASONS = [
  "member",
  "failures",
  "break",
  "banned",
  "suspended",
  "limited",
  "age_not_attested",
  "ai_participant_restricted",
  "no_member",
] as const;
