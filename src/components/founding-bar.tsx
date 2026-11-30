import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { formatDate } from "@/lib/format";
import { DEFAULT_LAUNCH_DATE } from "@/lib/launch";
import { usePhase } from "@/lib/phase";
import { getFoundingSpots } from "@/lib/founding.functions";
import { supabase } from "@/integrations/supabase/client";

const ANNUAL_PASS_CAP = 20;
type ScarcityCounts = { foundingClaimed: number; foundingCap: number; annualPassRemaining: number };

async function fetchScarcityCounts(): Promise<ScarcityCounts | null> {
  const [founding, annual] = await Promise.all([
    getFoundingSpots(),
    supabase.rpc("annual_pass_offer"),
  ]);
  if (!founding || annual.error || !annual.data) return null;

  const offer = annual.data as unknown as { remaining?: number; open?: boolean };
  if (typeof offer.remaining !== "number" || typeof offer.open !== "boolean") return null;

  return {
    foundingClaimed: Math.min(founding.cap, Math.max(0, founding.taken)),
    foundingCap: founding.cap,
    annualPassRemaining: Math.min(ANNUAL_PASS_CAP, Math.max(0, offer.remaining)),
  };
}

/** Sitewide founding strip. Counts are fetched from the live founding and Annual Pass RPCs; never hard-coded. */
export function FoundingBar() {
  const { t } = useTranslation("common");
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [counts, setCounts] = useState<ScarcityCounts | null>(null);
  const { launched, giveawayOpen, annualPassOpen } = usePhase();

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const next = await fetchScarcityCounts().catch((error) => {
        console.error("Founding scarcity counts unavailable", error);
        return null;
      });
      if (active) setCounts(next);
    };
    void refresh();
    const interval = setInterval(() => void refresh(), 60_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  if (path === "/join" || path === "/founding" || path.startsWith("/admin")) return null;

  const launch = formatDate(`${DEFAULT_LAUNCH_DATE}T12:00:00+02:00`);
  // At go-live (midnight SAST) Founding sign-ups close and this strip switches to the post-launch message by itself.
  const foundingText = launched
    ? t("foundingBar.closed")
    : counts
      ? `Founding Sign-Ups: ${counts.foundingClaimed} of ${counts.foundingCap} spots claimed`
      : t("foundingBar.text", { launch });
  const annualText =
    counts && annualPassOpen
      ? ` · ${counts.annualPassRemaining}/${ANNUAL_PASS_CAP} Annual Passes remaining`
      : "";
  const giveawayText = giveawayOpen ? t("foundingBar.giveaway") : null;

  return (
    <div className="bg-foreground px-3 py-2.5 text-center text-[11px] leading-snug text-background sm:px-4 sm:py-2 sm:text-sm">
      <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-center gap-x-3 gap-y-1 sm:flex-row">
        <span className="font-semibold" aria-live="polite">
          {foundingText}
          {annualText}
        </span>
        {giveawayText ? <span className="font-bold text-primary">{giveawayText}</span> : null}
        <Link
          to="/founding"
          className="inline-flex shrink-0 items-center font-bold underline underline-offset-2"
        >
          {launched ? t("foundingBar.ctaClosed") : t("foundingBar.cta")}
        </Link>
      </div>
    </div>
  );
}
