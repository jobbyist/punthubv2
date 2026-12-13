import { useOnboardingQuiet } from "@/hooks/use-onboarding-quiet";
import { useSession } from "@/components/session";
import { FixtureTickerBar } from "@/components/layout/fixture-ticker-bar";

/**
 * The strip above the header: the fixture ticker for everyone. Founding Member sign-ups are closed, so the old
 * signed-out campaign bar is gone (owner decision, 13 Dec 2026).
 */
export function ContextAwareTopStrip() {
  const { loading } = useSession();
  const onboarding = useOnboardingQuiet();

  if (onboarding && !loading) return null;
  return <FixtureTickerBar />;
}
