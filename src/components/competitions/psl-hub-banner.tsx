import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { CompetitionBadge } from "@/components/match/competition-badge";
import { trackEvent } from "@/lib/analytics";
import { PSL_NAME, PSL_SLUG } from "@/lib/competitions/directory";
import { cn } from "@/lib/utils";

export const PSL_HUB_PLACEMENTS = [
  "home",
  "discover",
  "fixtures",
  "leagues",
  "leaderboards",
  "teams",
  "soccer",
  "match",
  "punt_ai",
] as const;
export type PslHubPlacement = (typeof PSL_HUB_PLACEMENTS)[number];

/**
 * Entry point to the Betway Premiership hub (season league, weekly board, free PUNT AI previews). One line of copy
 * per placement (`banner.<placement>` in the competitions namespace). Clicks are counted by placement.
 */
export function PslHubBanner({
  placement,
  className,
}: {
  placement: PslHubPlacement;
  className?: string;
}) {
  const { t } = useTranslation("competitions");
  return (
    <Link
      to="/competitions/$slug"
      params={{ slug: PSL_SLUG }}
      onClick={() => trackEvent("psl_hub_entry_clicked", { placement })}
      className={cn(
        "group flex items-center gap-3 border border-primary/40 bg-primary-soft/40 p-3 transition-colors hover:border-primary hover:bg-primary-soft sm:p-4",
        className,
      )}
    >
      <CompetitionBadge name={PSL_NAME} showName={false} />
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-bold uppercase tracking-[.18em] text-primary">
          {t("banner.kicker")}
        </span>
        <span className="block font-display text-sm font-extrabold">
          {t(`banner.${placement}`)}
        </span>
      </span>
      <ArrowRight
        className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  );
}
