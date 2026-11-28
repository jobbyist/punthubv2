import { useState } from "react";

import { competitionMeta } from "@/lib/match/competition-meta";
import { cn } from "@/lib/utils";

const TONES = {
  ink: "bg-ink text-ink-foreground",
  primary: "bg-primary text-primary-foreground",
  soft: "bg-primary-soft text-primary",
} as const;

/**
 * League logo + competition name. The logo is cropped to fill a white circle so every league mark reads in light and dark
 * mode; a competition without a bundled logo (or one that fails to load) falls back to its monogram tile.
 * Logos are the organisers' trademarks, used only to identify the competition (see the legal pages).
 */
export function CompetitionBadge({
  name,
  showName = true,
  className,
}: {
  name: string;
  showName?: boolean;
  className?: string;
}) {
  const meta = competitionMeta(name);
  const [broken, setBroken] = useState(false);
  const logo = meta.logo && !broken ? meta.logo : null;
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      {logo ? (
        <span
          className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1 ring-border"
          title={showName ? undefined : name}
        >
          <img
            src={logo}
            alt={showName ? "" : name}
            width={28}
            height={28}
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
            className="size-full rounded-full object-cover"
          />
        </span>
      ) : (
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full px-0.5 font-display text-[9px] font-extrabold leading-none tracking-wide",
            TONES[meta.tone],
          )}
          aria-hidden={showName ? "true" : undefined}
          title={showName ? undefined : name}
        >
          {meta.short}
        </span>
      )}
      {showName && (
        <span className="truncate text-[11px] font-semibold text-muted-foreground">{name}</span>
      )}
    </span>
  );
}
