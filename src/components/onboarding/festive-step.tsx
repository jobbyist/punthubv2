import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { FestiveJoinCard } from "@/components/growth/festive-join-card";
import { ActionDock } from "@/components/onboarding/action-dock";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { isInLeague, loadFestiveCampaign } from "@/lib/festive-campaign";
import { getMemberSignals } from "@/lib/member-signals.functions";

/**
 * Sign-up step after the plan: offers the public Festive League once. Skipped silently (no flash, no extra tap) when
 * no festive league is running, the member is on a break, or they are already in it. The join card fires the
 * festive_card_* events itself; this step only adds the onboarding_step events.
 */
export function FestiveStep({ onNext }: { onNext: () => void }) {
  const { t } = useTranslation("auth");
  const [state, setState] = useState<"checking" | "show">("checking");
  const done = useRef(false);

  const next = (action: "continue" | "skipped") => {
    if (done.current) return;
    done.current = true;
    trackEvent("onboarding_step", { step: "festive", action });
    onNext();
  };

  useEffect(() => {
    let live = true;
    void (async () => {
      const c = await loadFestiveCampaign();
      if (!c) return live && next("skipped");
      const [signals, already] = await Promise.all([getMemberSignals(), isInLeague(c.invite_code)]);
      if (!live) return;
      if (signals.onBreak || already) return next("skipped");
      setState("show");
    })().catch(() => live && next("skipped"));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state === "checking") return <div className="h-40 animate-pulse bg-muted" aria-hidden />;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
          {t("join.festive.kicker")}
        </p>
        <h2 className="mt-2 text-xl">{t("join.festive.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("join.festive.subtitle")}</p>
      </div>
      <FestiveJoinCard placement="onboarding" />
      <ActionDock>
        <Button type="button" className="h-12 w-full text-base" onClick={() => next("continue")}>
          {t("join.festive.continue")}
        </Button>
      </ActionDock>
    </div>
  );
}
