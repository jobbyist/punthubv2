import { ArrowUpRight, Trophy } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";

/** Lightweight discovery link to the member's mini-league scoreboards, used on PSL-heavy surfaces. */
export function PslScoreboardEntry({
  placement,
  className,
}: {
  placement: "home" | "fixtures";
  className?: string;
}) {
  return (
    <Link
      to="/leagues"
      onClick={() => trackEvent("psl_scoreboard_entry_clicked", { placement })}
      className={cn(
        "group flex items-center gap-3 rounded-xl border border-primary/25 bg-gradient-to-r from-primary/10 via-primary/5 to-card p-3.5 transition-all hover:border-primary/50 hover:shadow-sm sm:p-4",
        className,
      )}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Trophy className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-black uppercase tracking-[0.18em] text-primary">
          PSL MINI-LEAGUE
        </span>
        <span className="mt-0.5 block font-display text-sm font-extrabold sm:text-base">
          PSL Score Predictors
        </span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          Track your score picks and see how your league is shaping up.
        </span>
      </span>
      <ArrowUpRight
        className="size-5 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  );
}
