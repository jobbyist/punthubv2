import { useOnboardingQuiet } from "@/hooks/use-onboarding-quiet";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { NpiForm } from "@/components/growth/npi-form";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useConsentBannerPending, useOverlaySlot } from "@/hooks/use-overlay-slot";
import { adsAllowedOn } from "@/lib/ads";
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";
import { getMemberSignals } from "@/lib/member-signals.functions";
import {
  countVisit,
  EMPTY_NPI_STATE,
  NPI_DELAY_MS,
  npiDue,
  parseNpiState,
  type NpiState,
} from "@/lib/npi";

const KEY = "puntr:npi";

/** True once the member has followed a team and made a pick. */
async function usedCoreFeatures(userId: string): Promise<boolean> {
  const db = supabase as unknown as SupabaseClient;
  const [follows, picks] = await Promise.all(
    ["team_follows", "predictions"].map((table) =>
      db.from(table).select("user_id").eq("user_id", userId).limit(1),
    ),
  );
  return Boolean(follows?.data?.length && picks?.data?.length);
}

function read(): NpiState {
  try {
    return parseNpiState(window.localStorage.getItem(KEY));
  } catch {
    // Without storage the pop-up could not remember a dismissal, so it never opens.
    return { ...EMPTY_NPI_STATE, joined: true };
  }
}

function write(state: NpiState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage blocked */
  }
}

export function NpiPopup() {
  const { t } = useTranslation("common");
  const { user, profile, loading } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const consentPending = useConsentBannerPending();
  const pages = useRef(0);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const onboarding = useOnboardingQuiet();
  const { blocked } = useOverlaySlot(ready && !open && !onboarding);

  useEffect(() => {
    pages.current += 1;
    setReady(false);
    // Signed-in members who finished sign-up only.
    if (loading || !user || !profile) return;
    const state = countVisit(read(), Date.now());
    write(state);
    if (!npiDue(state, Date.now(), path, !adsAllowedOn(path))) return;
    const delay = pages.current > 1 ? NPI_DELAY_MS.later : NPI_DELAY_MS.first;
    let live = true;
    const timer = window.setTimeout(() => {
      // Members on a break see no promotion; if that cannot be checked, none is shown.
      void Promise.all([getMemberSignals(), usedCoreFeatures(user.id)])
        .then(([signals, used]) => live && !signals.onBreak && used && setReady(true))
        .catch(() => undefined);
    }, delay);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [path, loading, user, profile]);

  useEffect(() => {
    if (!ready || open || consentPending || blocked) return;
    // One frame later, so another dialog opening now is noticed first.
    const timer = window.setTimeout(() => {
      if (document.body.hasAttribute("data-scroll-locked")) return;
      const s = read();
      write({ ...s, shows: s.shows + 1, lastAt: Date.now() });
      setOpen(true);
      setReady(false);
      trackEvent("npi_popup_shown", { authenticated: Boolean(user) });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [ready, open, consentPending, blocked, user]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="z-[80] max-h-[90dvh] max-w-md gap-0 overflow-y-auto rounded-none p-0 sm:rounded-none">
        <div className="bg-ink px-6 py-7 text-ink-foreground">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em]">
            {t("npi.eyebrow")}
          </p>
          <DialogTitle className="mt-3 font-display text-4xl font-extrabold uppercase leading-[0.95]">
            No
            <br />
            Punt
            <br />
            Intended
            <span aria-hidden className="ml-1 inline-block size-2.5 bg-primary" />
          </DialogTitle>
        </div>
        <div className="space-y-3 p-6">
          <p className="text-base font-bold">{t("npi.headline")}</p>
          <DialogDescription>{t("npi.body")}</DialogDescription>
          <NpiForm
            source="popup"
            initialEmail={user?.email ?? ""}
            authenticated={Boolean(user)}
            onJoined={() => write({ ...read(), joined: true })}
            onNavigate={() => setOpen(false)}
          />
          <RgNotice variant="compact" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
