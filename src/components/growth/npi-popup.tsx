import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useConsentBannerPending, useOverlaySlot } from "@/hooks/use-overlay-slot";
import { adsAllowedOn } from "@/lib/ads";
import { trackEvent } from "@/lib/analytics";
import { getMemberSignals } from "@/lib/member-signals.functions";
import { NPI_DELAY_MS, npiDue, parseNpiState, type NpiState } from "@/lib/npi";
import { joinNpiWaitlist } from "@/lib/npi.functions";

const KEY = "puntr:npi";

function read(): NpiState {
  try {
    return parseNpiState(window.localStorage.getItem(KEY));
  } catch {
    // Without storage the pop-up could not remember a dismissal, so it never opens.
    return { shows: 0, lastAt: 0, joined: true };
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
  const { user, loading } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const consentPending = useConsentBannerPending();
  const pages = useRef(0);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "busy" | "done" | "error">("idle");
  const { blocked } = useOverlaySlot(ready && !open);

  useEffect(() => {
    pages.current += 1;
    setReady(false);
    if (loading || !npiDue(read(), Date.now(), path, !adsAllowedOn(path))) return;
    const delay = pages.current > 1 ? NPI_DELAY_MS.later : NPI_DELAY_MS.first;
    let live = true;
    const timer = window.setTimeout(() => {
      if (!user) return setReady(true);
      // Members on a break see no promotion; if that cannot be checked, none is shown.
      void getMemberSignals()
        .then((s) => live && !s.onBreak && setReady(true))
        .catch(() => undefined);
    }, delay);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [path, loading, user]);

  useEffect(() => {
    if (!ready || open || consentPending || blocked) return;
    // One frame later, so another dialog opening now is noticed first.
    const timer = window.setTimeout(() => {
      if (document.body.hasAttribute("data-scroll-locked")) return;
      const s = read();
      write({ ...s, shows: s.shows + 1, lastAt: Date.now() });
      setEmail(user?.email ?? "");
      setOpen(true);
      setReady(false);
      trackEvent("npi_popup_shown", { authenticated: Boolean(user) });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [ready, open, consentPending, blocked, user]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setStatus("busy");
    try {
      const r = await joinNpiWaitlist({ data: { email, consent, website } });
      if (!r.ok) return setStatus("error");
      write({ ...read(), joined: true });
      setStatus("done");
      trackEvent("npi_waitlist_joined", { authenticated: Boolean(user) });
    } catch {
      setStatus("error");
    }
  }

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
          {status === "done" ? (
            <p role="status" className="bg-primary-soft p-3 text-sm font-semibold">
              {t("npi.done")}
            </p>
          ) : (
            <form onSubmit={(e) => void submit(e)} className="space-y-3">
              <Input
                type="email"
                required
                autoComplete="email"
                aria-label={t("npi.email")}
                placeholder={t("npi.email")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-none"
              />
              <input
                tabIndex={-1}
                autoComplete="off"
                aria-hidden
                className="hidden"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
              <label className="flex items-start gap-2 text-xs">
                <input
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 accent-primary"
                />
                <span>
                  {t("npi.consent")}{" "}
                  <Link
                    to="/privacy"
                    className="text-primary underline"
                    onClick={() => setOpen(false)}
                  >
                    {t("npi.privacy")}
                  </Link>
                </span>
              </label>
              {status === "error" && (
                <p role="alert" className="text-xs text-destructive">
                  {t("npi.error")}
                </p>
              )}
              <Button type="submit" className="w-full rounded-none" disabled={status === "busy"}>
                {t("npi.join")}
              </Button>
            </form>
          )}
          <RgNotice variant="compact" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
