import { Link } from "@tanstack/react-router";
import { Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { setOpenPopup, usePopupGate } from "@/components/growth/popup-gate";
import { useOnboardingQuiet } from "@/hooks/use-onboarding-quiet";
import { useConsentBannerPending } from "@/hooks/use-overlay-slot";
import { trackEvent } from "@/lib/analytics";
import {
  festiveHref,
  isInLeague,
  loadFestiveCampaign,
  type FestiveCampaign,
  giveawayCopyArgs,
} from "@/lib/festive-campaign";
import { getMemberSignals } from "@/lib/member-signals.functions";
import { formatDayMonth } from "@/lib/format";
import { showsMemberCount } from "@/lib/leagues-data";
import { logPopupEvent } from "@/lib/popup-settings";

const KEY = "festive_league";

/**
 * Invites visitors and members to the public Festive League. Controlled from Admin > Pop-ups. Never shows to someone
 * already in the league, on a break, in onboarding, or while the cookie banner is waiting.
 */
export function FestiveLeaguePopup() {
  const { t, i18n } = useTranslation("leagues");
  const { isSignedIn, loading } = useSession();
  const gate = usePopupGate(KEY);
  const consentPending = useConsentBannerPending();
  const onboarding = useOnboardingQuiet();
  const [campaign, setCampaign] = useState<FestiveCampaign | null>(null);
  const [eligible, setEligible] = useState(false);
  const [open, setOpen] = useState(false);

  const ready = gate.allowed && !loading && !consentPending && !onboarding;

  useEffect(() => {
    if (!ready) {
      setEligible(false);
      return;
    }
    let live = true;
    void (async () => {
      const c = await loadFestiveCampaign();
      if (!live || !c) return;
      if (isSignedIn) {
        if ((await getMemberSignals()).onBreak || (await isInLeague(c.invite_code))) return;
      }
      if (live) {
        setCampaign(c);
        setEligible(true);
      }
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ready, isSignedIn]);

  useEffect(() => {
    if (!eligible || !campaign) return;
    const timer = window.setTimeout(() => {
      setOpen(true);
      setOpenPopup(KEY);
      gate.markShown();
      logPopupEvent(KEY, "shown", isSignedIn);
      trackEvent("popup_shown", { popup: KEY });
    }, gate.delayMs);
    return () => window.clearTimeout(timer);
    // The delay restarts only when the pop-up becomes eligible.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligible, campaign]);

  const close = (how: "dismissed" | "clicked") => {
    setOpen(false);
    setOpenPopup(null);
    setEligible(false);
    logPopupEvent(KEY, how, isSignedIn);
    trackEvent(how === "clicked" ? "popup_clicked" : "popup_dismissed", { popup: KEY });
  };

  if (!campaign) return null;
  const range = {
    from: campaign.starts_at ? formatDayMonth(campaign.starts_at, "long") : "",
    to: campaign.ends_at ? formatDayMonth(campaign.ends_at, "long") : "",
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close("dismissed")}>
      <DialogContent className="overflow-hidden border-0 bg-[#0c100d] p-0 text-white sm:max-w-md [&>button]:hidden">
        <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-[#16A34A]/20 blur-3xl" />
        <div className="relative p-6">
          <button
            type="button"
            onClick={() => close("dismissed")}
            aria-label={t("festive.popup.close")}
            className="absolute right-3 top-3 p-2 text-white/60 hover:text-white"
          >
            <X className="size-4" aria-hidden />
          </button>
          <p className="flex items-center gap-2 text-xs font-bold text-[#4ADE80]">
            <span className="rounded-full bg-[#16A34A] px-1.5 py-0.5 text-white">
              {t("festive.promo.tag")}
            </span>
            {t("festive.promo.kicker")}
          </p>
          <DialogTitle className="mt-3 font-display text-4xl font-black leading-[.92] tracking-[-.05em]">
            {t("festive.promo.title1")}{" "}
            <span className="text-[#4ADE80]">{t("festive.promo.title2")}</span>
          </DialogTitle>
          <DialogDescription className="mt-3 text-sm leading-relaxed text-white/70">
            {t("festive.popup.body", range)}
          </DialogDescription>
          {showsMemberCount(campaign.members) && (
            <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-white/80">
              <Users className="size-4 text-[#4ADE80]" aria-hidden />
              {t("festive.members", { count: campaign.members })}
            </p>
          )}
          {campaign.giveaway_open && (
            <p className="mt-3 border border-[#4ADE80]/35 bg-[#16A34A]/10 p-3 text-xs leading-relaxed text-white/80">
              <span className="mr-1.5 border border-white/30 px-1 text-xs font-bold">
                {t("festive.ad")}
              </span>
              {t("festive.giveawayLine", giveawayCopyArgs(campaign, t, i18n.language))}
            </p>
          )}
          <Link
            to={festiveHref(campaign.invite_code)}
            onClick={() => close("clicked")}
            className="rounded-2xl mt-5 inline-flex h-11 w-full items-center justify-center bg-[#16A34A] px-5 text-sm font-extrabold text-white hover:bg-[#1E9752]"
          >
            {t("festive.cta")}
          </Link>
          <button
            type="button"
            onClick={() => close("dismissed")}
            className="mt-2 w-full py-2 text-xs font-semibold text-white/60 hover:text-white"
          >
            {t("festive.popup.later")}
          </button>
          <p className="mt-3 text-xs font-semibold text-white/40">
            {campaign.giveaway_open ? t("festive.promo.fineGiveaway") : t("festive.promo.fine")}
          </p>
          <RgNotice variant="compact" className="mt-2 !text-white/50" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
