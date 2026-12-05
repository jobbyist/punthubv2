import { useOnboardingQuiet } from "@/hooks/use-onboarding-quiet";
import { useSession } from "@/components/session";
import { FoundingBar } from "@/components/founding-bar";
import { FixtureTickerBar } from "@/components/layout/fixture-ticker-bar";
import { usePhase } from "@/lib/phase";

/**
 * SSR starts in the pre-launch state. The launch phase is resolved after hydration so the server
 * and first client render are deterministic; the authenticated session then selects the member strip.
 */
export function ContextAwareTopStrip() {
  const { loading, isSignedIn } = useSession();
  const { giveawayOpen, annualPassOpen } = usePhase();
  const onboarding = useOnboardingQuiet();

  if (onboarding && !loading) return null;
  // Signed-out visitors keep seeing the campaign strip (it switches to its post-launch text at go-live) for as long
  // as the draw or the Annual Pass is open; signed-in members get the fixture ticker.
  const campaignOpen = giveawayOpen || annualPassOpen;
  if (loading || (!isSignedIn && campaignOpen)) return <FoundingBar />;
  return <FixtureTickerBar />;
}
