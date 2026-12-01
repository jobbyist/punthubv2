import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";

export type OnboardingVariant = "variant_a" | "variant_b";
export const ONBOARDING_EXPERIMENT = "onboarding_v1";
const STORAGE_KEY = "puntr_exp_onboarding_v1";

export function getOnboardingVariant(): OnboardingVariant {
  if (typeof window === "undefined") return "variant_b";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "variant_a" || stored === "variant_b") return stored;
    const variant: OnboardingVariant = Math.random() < 0.5 ? "variant_a" : "variant_b";
    window.localStorage.setItem(STORAGE_KEY, variant);
    return variant;
  } catch {
    return "variant_b";
  }
}

export async function assignOnboardingVariant(userId?: string): Promise<OnboardingVariant> {
  const variant = getOnboardingVariant();
  const assignedKey = `puntr:exp:assigned:${userId ?? "anonymous"}`;
  let shouldTrack = true;
  try {
    shouldTrack = window.sessionStorage.getItem(assignedKey) !== variant;
    if (shouldTrack) window.sessionStorage.setItem(assignedKey, variant);
  } catch {
    // Analytics is consent-gated independently; assignment still works for this session.
  }
  if (shouldTrack) {
    trackEvent("onboarding_experiment_assigned", {
      experiment: ONBOARDING_EXPERIMENT,
      variant,
    });
  }
  if (userId) {
    try {
      await supabase.auth.updateUser({
        data: { onboarding_experiment: ONBOARDING_EXPERIMENT, onboarding_variant: variant },
      });
    } catch {
      // User metadata sync is best-effort; local assignment remains the experiment source.
    }
  }
  return variant;
}

export function trackRetentionCohort(createdAt: string | undefined, variant: OnboardingVariant, userId?: string) {
  if (!createdAt || !userId || typeof window === "undefined") return;
  const ageDays = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000);
  if (ageDays !== 1 && ageDays !== 7 && ageDays !== 30) return;
  const key = `puntr:retention:${userId}:d${ageDays}`;
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {
    // If storage is blocked, emit at most once during this component lifetime.
  }
  trackEvent("retention_ping", { cohort_day: ageDays, variant });
}
