/** Who is due which onboarding email. Pure, so it is unit-tested. Each member gets each step at most once. */

export const ONBOARDING_STEPS = [
  "finish_signup",
  "first_pick",
  "follow_teams",
  "rewards_guide",
  "matchday_habit",
  "try_tools",
  "your_record",
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Days after sign-up before a step is due. Accounts older than MAX_AGE_DAYS are never enrolled. */
export const STEP_AFTER_DAYS: Record<OnboardingStep, number> = {
  finish_signup: 1,
  first_pick: 2,
  follow_teams: 5,
  rewards_guide: 7,
  matchday_habit: 9,
  try_tools: 13,
  your_record: 18,
};
export const MAX_AGE_DAYS = 30;

export interface OnboardingMember {
  createdAt: string;
  hasProfile: boolean;
  hasPick: boolean;
  followsTeam: boolean;
}

export function isDue(step: OnboardingStep, m: OnboardingMember, now: Date): boolean {
  const days = (now.getTime() - Date.parse(m.createdAt)) / 86_400_000;
  if (!(days >= STEP_AFTER_DAYS[step] && days <= MAX_AGE_DAYS)) return false;
  if (step === "finish_signup") return !m.hasProfile;
  if (!m.hasProfile) return false;
  if (step === "first_pick") return !m.hasPick;
  if (step === "follow_teams") return !m.followsTeam;
  if (step === "your_record") return m.hasPick;
  return true;
}

export function isOnboardingStep(v: unknown): v is OnboardingStep {
  return ONBOARDING_STEPS.includes(v as OnboardingStep);
}
