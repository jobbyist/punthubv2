import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { PickReview } from "@/components/picks/pick-review";
import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import { needsOnboardingFavourites } from "@/lib/onboarding";
import { saveFavourites } from "@/lib/preferences";
import { pendingPicks, rememberPendingPicks, type PickDraft } from "@/lib/quick-picks";

/**
 * Last sign-up step for members who made a pick before joining: check it and lock it. Teams and plan are skipped on
 * this path (they stay on the free plan and can follow teams any time). As with league invites, a soccer-only
 * preferences row is saved so the required-favourites check does not send them back here. "Later" keeps the picks
 * selected in the Matchday Hub.
 */
export function PickStep({ onNext }: { onNext: () => void }) {
  const { t } = useTranslation("auth");
  const { user, profile } = useSession();
  const [drafts, setDrafts] = useState<PickDraft[]>(() => pendingPicks());
  const saved = useRef(false);
  const left = useRef(false);

  useEffect(() => {
    if (saved.current || !user || !profile) return;
    saved.current = true;
    void (async () => {
      if (await needsOnboardingFavourites(user.id, user.created_at))
        await saveFavourites(profile.id, { sports: ["soccer"], competitions: [] });
    })().catch((error: unknown) => console.error("onboarding preferences failed", error));
  }, [user, profile]);

  const leave = (action: "locked" | "later" | "removed") => {
    if (left.current) return;
    left.current = true;
    trackEvent("onboarding_step", { step: "pick", action });
    onNext();
  };

  if (!user || !profile)
    return <div className="h-40 animate-pulse rounded-xl bg-muted" aria-busy />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl">{t("join.pick.title", { count: Math.max(1, drafts.length) })}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("join.pick.body")}</p>
      </div>
      <PickReview
        drafts={drafts}
        onChange={(next) => {
          setDrafts(next);
          rememberPendingPicks(next);
        }}
        onDone={() => leave("locked")}
      />
      <button
        type="button"
        onClick={() => leave(drafts.length ? "later" : "removed")}
        className="min-h-11 w-full text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        {t("join.pick.later")}
      </button>
      <p className="text-xs text-muted-foreground">{t("join.pick.teamsLater")}</p>
    </div>
  );
}
