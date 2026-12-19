import { useState } from "react";

import { leagueLogoFor, useLeagueLogos } from "@/lib/badges/league-logo-store";
import { competitionMeta } from "@/lib/match/competition-meta";
import { cn } from "@/lib/utils";

const TONES = {
  ink: "bg-ink text-ink-foreground",
  primary: "bg-primary text-primary-foreground",
  soft: "bg-primary-soft text-primary",
} as const;

/**
 * League logo + competition name. The whole logo sits inside a white circle (never cropped) so every league mark reads in
 * light and dark mode. The stored official logo (league_logos) comes first, then the bundled one; a competition with
 * neither (or whose logos fail to load) falls back to its monogram tile.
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
  const logos = useLeagueLogos();
  const [broken, setBroken] = useState<string[]>([]);
  const candidates = [leagueLogoFor(logos, meta.key, meta.logo), meta.logo].filter(
    (src): src is string => Boolean(src) && !broken.includes(src as string),
  );
  const logo = candidates[0] ?? null;
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      {logo ? (
        <span
          className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-white p-1 ring-1 ring-border"
          title={showName ? undefined : name}
        >
          <img
            src={logo}
            alt={showName ? "" : name}
            width={28}
            height={28}
            loading="lazy"
            decoding="async"
            onError={() => setBroken((b) => [...b, logo])}
            className="size-full object-contain"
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
