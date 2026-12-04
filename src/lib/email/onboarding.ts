/** Who is due which onboarding email. Pure, so it is unit-tested. Each member gets each step at most once. */

export const ONBOARDING_STEPS = ["finish_signup", "first_pick", "follow_teams"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Days after sign-up before a step is due. Accounts older than MAX_AGE_DAYS are never enrolled. */
export const STEP_AFTER_DAYS: Record<OnboardingStep, number> = {
  finish_signup: 1,
  first_pick: 2,
  follow_teams: 5,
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
  return step === "first_pick" ? !m.hasPick : !m.followsTeam;
}

export function isOnboardingStep(v: unknown): v is OnboardingStep {
  return ONBOARDING_STEPS.includes(v as OnboardingStep);
}
