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
  size = "sm",
  alt,
  className,
}: {
  name: string;
  showName?: boolean;
  /** "lg" is the large hero logo on a league page; "sm" is the inline badge. */
  size?: "sm" | "lg";
  /** Alt text for the logo when the name isn't shown (defaults to the league name). */
  alt?: string;
  className?: string;
}) {
  const large = size === "lg";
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
          className={cn(
            "grid shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1 ring-border",
            large ? "size-20 p-2.5 sm:size-24" : "size-7 p-1",
          )}
          title={showName ? undefined : name}
        >
          <img
            src={logo}
            alt={showName ? "" : (alt ?? name)}
            width={large ? 96 : 28}
            height={large ? 96 : 28}
            loading={large ? "eager" : "lazy"}
            decoding="async"
            onError={() => setBroken((b) => [...b, logo])}
            className="size-full object-contain"
          />
        </span>
      ) : (
        <span
          className={cn(
            "grid shrink-0 place-items-center rounded-full px-0.5 font-display font-extrabold leading-none tracking-wide",
            large ? "size-20 text-xl sm:size-24" : "size-7 text-[9px]",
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
