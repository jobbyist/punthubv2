import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

/** The PuntPoints wordmark, a sibling of the PuntPicks one: green square mark, Montserrat display type. */
export function PuntPointsLogo({ onInk = false, className }: { onInk?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-lg font-extrabold leading-none", className)}>
      <span className="grid size-7 place-items-center bg-primary text-primary-foreground" aria-hidden="true">
        <Star className="size-4" />
      </span>
      <span className={onInk ? "text-ink-foreground" : "text-foreground"}>
        Punt<span className="text-primary">Points</span>
      </span>
    </span>
  );
}
