/** One place for what a signed-in member is prompted to do next. Rules run on first-party data only. */
import type { Segment } from "@/lib/user-context";

export interface MemberSignals {
  balance: number;
  pro: boolean;
  /** An active break or self-exclusion: nothing is promoted. */
  onBreak: boolean;
}

export type PromptKey = "firstPick" | "lowBalance" | "resumeMatch" | "favourites";

/** Fewer credits than this counts as running low (one PUNT AI answer costs 2). */
export const LOW_BALANCE = 3;

export interface PromptInput {
  segment: Segment;
  signals: MemberSignals | null;
  lastMatchId: string | null;
  hasFavourites: boolean;
  dismissed: (key: PromptKey) => boolean;
}

/** At most one prompt at a time; none while signals are unknown or the member is on a break. */
export function pickPrompt(input: PromptInput): PromptKey | null {
  const { segment, signals } = input;
  if (!signals || signals.onBreak) return null;
  if (segment !== "member-onboarding" && segment !== "member-active") return null;
  const candidates: [PromptKey, boolean][] = [
    ["firstPick", segment === "member-onboarding"],
    // Only people who have bought or been given credits and are nearly out; never a first-time upsell.
    ["lowBalance", !signals.pro && signals.balance > 0 && signals.balance < LOW_BALANCE],
    ["resumeMatch", Boolean(input.lastMatchId)],
    ["favourites", !input.hasFavourites],
  ];
  return candidates.find(([key, on]) => on && !input.dismissed(key))?.[0] ?? null;
}
