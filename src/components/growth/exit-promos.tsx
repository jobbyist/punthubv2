import type { SupabaseClient } from "@supabase/supabase-js";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useOnboardingQuiet } from "@/hooks/use-onboarding-quiet";
import { useConsentBannerPending } from "@/hooks/use-overlay-slot";
import { supabase } from "@/integrations/supabase/client";
import { adsAllowedOn } from "@/lib/ads";
import { trackEvent } from "@/lib/analytics";
import {
  countdown,
  markPromoDone,
  pickPromo,
  promoDwellMs,
  readPromo,
  writePromo,
  type PromoId,
} from "@/lib/exit-promo";
import { submitForm } from "@/lib/forms.functions";
import { getMemberSignals } from "@/lib/member-signals.functions";
import { GIVEAWAY_CLOSES_AT } from "@/lib/phase";

const QUIET =
  /^\/(join|admin|wallet|account|responsible-play|privacy|terms|cookies|support|feedback|referrals|rewards)/;

/** Which campaigns this person can still act on. Members on a break see none. */
async function eligiblePromos(userId: string | undefined): Promise<PromoId[]> {
  const drawOpen = Date.now() < Date.parse(GIVEAWAY_CLOSES_AT);
  if (!userId) return drawOpen ? ["draw", "join"] : ["join"];
  if ((await getMemberSignals()).onBreak) return [];
  const list: PromoId[] = ["survey"];
  if (drawOpen) {
    const { data } = await (supabase as unknown as SupabaseClient).rpc(
      "my_giveaway_referral_status",
    );
    const status = (data as { status?: string } | null)?.status;
    if (status === "submitted") markPromoDone("draw");
    // Founding Members and rejected entries have nothing to do on the referral entry form.
    else if (status === "not_entered") list.unshift("draw");
  }
  return list;
}

function Countdown() {
  const { t } = useTranslation("common");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const left = countdown(Date.parse(GIVEAWAY_CLOSES_AT), now);
  return (
    <div role="timer" className="grid grid-cols-4 gap-2 text-center">
      {(["days", "hours", "minutes", "seconds"] as const).map((unit) => (
        <div key={unit} className="bg-ink py-2 text-ink-foreground">
          <p className="font-display text-2xl font-extrabold tnum">
            {String(left[unit]).padStart(2, "0")}
          </p>
          <p className="text-[10px] uppercase tracking-wide opacity-80">
            {t(`promo.unit.${unit}`)}
          </p>
        </div>
      ))}
    </div>
  );
}

function Survey({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation("common");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState("busy");
    const result = await submitForm({
      data: { form: "survey", message: message.trim(), meta: { source: "exit_popup" } },
    }).catch(() => ({ ok: false }));
    if (!result.ok) return setState("error");
    setState("done");
    onDone();
  };
  if (state === "done")
    return (
      <p role="status" className="bg-primary-soft p-3 text-sm font-semibold">
        {t("promo.survey.done")}
      </p>
    );
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3">
      <Textarea
        required
        minLength={10}
        maxLength={1000}
        aria-label={t("promo.survey.label")}
        placeholder={t("promo.survey.label")}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      {state === "error" && (
        <p role="alert" className="text-xs text-destructive">
          {t("promo.survey.error")}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={state === "busy"}>
        {t("promo.survey.cta")}
      </Button>
    </form>
  );
}

/** One pop-up when someone is about to leave a page they have spent time on. Never during sign-up. */
export function ExitPromos() {
  const { t } = useTranslation("common");
  const { user, loading } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const onboarding = useOnboardingQuiet();
  const consentPending = useConsentBannerPending();
  const [promo, setPromo] = useState<PromoId | null>(null);
  const shownThisVisit = useRef(false);
  const userId = user?.id;
  const quiet = loading || onboarding || consentPending || QUIET.test(path) || !adsAllowedOn(path);

  useEffect(() => {
    if (user) markPromoDone("join");
  }, [user]);

  useEffect(() => {
    if (quiet || shownThisVisit.current) return;
    const initial = readPromo();
    if (!initial) return;
    writePromo(initial);
    const armedAt = Date.now() + promoDwellMs(initial.seed);
    let live = true;
    let firing = false;
    let peak = window.scrollY;

    const leave = async () => {
      if (firing || shownThisVisit.current || Date.now() < armedAt) return;
      if (document.body.hasAttribute("data-scroll-locked")) return;
      if (document.activeElement?.matches("input, textarea, select")) return;
      firing = true;
      try {
        const eligible = await eligiblePromos(userId);
        const state = readPromo();
        const next = state && pickPromo(state, eligible, Date.now());
        if (!live || !state || !next) return;
        shownThisVisit.current = true;
        writePromo({
          ...state,
          lastAt: Date.now(),
          shows: { ...state.shows, [next]: (state.shows[next] ?? 0) + 1 },
        });
        setPromo(next);
        trackEvent("promo_shown", { feature: next });
      } catch {
        // If eligibility cannot be checked, nothing is shown.
      } finally {
        firing = false;
      }
    };
    // Desktop: the pointer leaves through the top. Phones: a long scroll back up, or coming back to the tab.
    const onMouseOut = (e: MouseEvent) => {
      if (!e.relatedTarget && e.clientY <= 0) void leave();
    };
    const onScroll = () => {
      const y = window.scrollY;
      if (y > peak) peak = y;
      else if (peak > 600 && peak - y > 500 && window.innerWidth < 1024) {
        peak = y;
        void leave();
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void leave();
    };
    document.addEventListener("mouseout", onMouseOut);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      document.removeEventListener("mouseout", onMouseOut);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [quiet, path, userId]);

  if (!promo) return null;
  const close = () => setPromo(null);
  const act = () => {
    trackEvent("promo_clicked", { feature: promo });
    close();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="z-[80] max-h-[90dvh] max-w-md gap-4 overflow-y-auto rounded-none sm:rounded-none">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
          {t(`promo.${promo}.eyebrow`)}
        </p>
        <DialogTitle className="font-display text-2xl font-extrabold">
          {t(`promo.${promo}.title`)}
        </DialogTitle>
        <DialogDescription>{t(`promo.${promo}.body`)}</DialogDescription>
        {promo === "draw" && (
          <>
            <Countdown />
            <p className="text-xs text-muted-foreground">
              {t("promo.draw.fine")}{" "}
              <Link to="/feedback" hash="draw-rules" className="underline" onClick={close}>
                {t("promo.draw.rules")}
              </Link>
            </p>
          </>
        )}
        {promo === "survey" ? (
          <Survey
            onDone={() => {
              markPromoDone("survey");
              trackEvent("promo_completed", { feature: "survey" });
            }}
          />
        ) : (
          <Button asChild className="w-full">
            <Link to={promo === "draw" && userId ? "/referrals" : "/join"} onClick={act}>
              {t(`promo.${promo}.cta`)}
            </Link>
          </Button>
        )}
        <RgNotice variant="compact" />
      </DialogContent>
    </Dialog>
  );
}
