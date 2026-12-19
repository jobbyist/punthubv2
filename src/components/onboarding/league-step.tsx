import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { ActionDock } from "@/components/onboarding/action-dock";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { isInLeague } from "@/lib/festive-campaign";
import { fetchLeaguePreview, joinLeague } from "@/lib/leagues-data";
import { needsOnboardingFavourites } from "@/lib/onboarding";
import { forgetPendingLeague } from "@/lib/pool-move";
import { saveFavourites } from "@/lib/preferences";
import { forgetRef, storedRef } from "@/lib/ref-store";

/**
 * Sign-up step for members who arrived from a league invite (/join?next=/l/CODE), for example from a Meta ad for
 * the Festive League. They asked to join that league when they tapped "Sign up", so it is joined here and the
 * favourites and plan steps are skipped: the next thing they see is the Matchday Hub, where they make picks.
 *
 * Favourites stay optional: a soccer-only preferences row is saved so the required-favourites check does not send
 * the member back to /join, and they can add teams later on their account page. If the join fails (full league,
 * on a break, league limit), the member falls back to the normal favourites step and nothing is lost.
 */
export function LeagueStep({
  code,
  onNext,
  onFallback,
}: {
  code: string;
  onNext: () => void;
  onFallback: () => void;
}) {
  const { t } = useTranslation("auth");
  const { user, profile } = useSession();
  const [name, setName] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !user || !profile) return;
    started.current = true;
    void (async () => {
      try {
        const [preview, already] = await Promise.all([
          fetchLeaguePreview(code).catch(() => null),
          isInLeague(code),
        ]);
        // Count a join only when one happens, so league_joined stays a true activation signal.
        if (!already) {
          await joinLeague(code, storedRef());
          trackEvent("league_joined", { via: "signup" });
        }
        // Joined (or already in): the sign-up's own "join the pending league" step must not run a second time.
        forgetPendingLeague();
        forgetRef();
        if (await needsOnboardingFavourites(user.id, user.created_at))
          await saveFavourites(profile.id, { sports: ["soccer"], competitions: [] });
        trackEvent("onboarding_step", {
          step: "league",
          action: already ? "already_in" : "joined",
        });
        setName(preview?.name ?? "");
      } catch (err) {
        console.error("onboarding league join failed", err);
        trackEvent("onboarding_step", { step: "league", action: "failed" });
        onFallback();
      }
    })();
  }, [code, user, profile, onFallback]);

  if (name === null)
    return (
      <div className="space-y-3" aria-busy>
        <p className="text-sm text-muted-foreground">{t("join.league.joining")}</p>
        <div className="h-32 animate-pulse bg-muted" aria-hidden />
      </div>
    );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
          {t("join.league.kicker")}
        </p>
        <h2 className="mt-2 text-xl">{t("join.league.title", { name: name || "Puntr" })}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("join.league.body")}</p>
        <p className="mt-3 text-xs text-muted-foreground">{t("join.league.later")}</p>
      </div>
      <ActionDock>
        <Button type="button" className="h-12 w-full text-base" onClick={onNext}>
          {t("join.league.cta")}
        </Button>
      </ActionDock>
    </div>
  );
}
