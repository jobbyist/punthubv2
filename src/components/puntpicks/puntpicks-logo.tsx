import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

/** The PuntPicks wordmark: a green square mark and Montserrat display type. `onInk` for dark panels. */
export function PuntPicksLogo({ onInk = false, className }: { onInk?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-lg font-extrabold leading-none", className)}>
      <span className="grid size-7 place-items-center bg-primary text-primary-foreground" aria-hidden="true">
        <Sparkles className="size-4" />
      </span>
      <span className={onInk ? "text-ink-foreground" : "text-foreground"}>
        Punt<span className="text-primary">Picks</span>
      </span>
    </span>
  );
}
