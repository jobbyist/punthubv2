import { useTranslation } from "react-i18next";

import type { OddsSource } from "@/lib/odds/fair";
import { cn } from "@/lib/utils";

export const POLYMARKET_LOGO =
  "https://hucjuekhitjuygcoomhw.supabase.co/storage/v1/object/public/puntr-fantasy-arena-public/fantasy-arena/commercial/IMG_3257.webp";

/** The Polymarket logo on its own white plate, so the blue mark reads in light, dark and on a stage. */
export function PolymarketMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 shrink-0 items-center rounded-full bg-white px-2.5 ring-1 ring-black/10",
        className,
      )}
    >
      <img
        src={POLYMARKET_LOGO}
        alt="Polymarket"
        width={62}
        height={16}
        className="h-4 w-auto"
        loading="lazy"
        referrerPolicy="no-referrer"
      />
    </span>
  );
}

/** Says where the odds on screen come from: Polymarket's logo, or "Puntr estimate". Never left out. */
export function OddsSourceTag({ source, className }: { source: OddsSource; className?: string }) {
  const { t } = useTranslation("slips");
  if (source === "polymarket") return <PolymarketMark {...(className ? { className } : {})} />;
  return (
    <span
      className={cn(
        "inline-flex h-7 shrink-0 items-center rounded-full bg-primary-soft px-2.5 text-xs font-semibold text-accent-foreground",
        className,
      )}
    >
      {t("odds.puntr")}
    </span>
  );
}
