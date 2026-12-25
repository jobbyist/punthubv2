import type { LucideIcon } from "lucide-react";
import { HeartHandshake, Medal, MessageCircle, Swords } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The feature wordmark family: a rounded green mark holding the feature's icon, then the name in Montserrat with the
 * second part in green. PuntPicks and PuntPoints keep their own components (same shape); this one draws the marks
 * for Mini-Leagues, Duels and Tipster Support so every feature page carries a logo.
 */
export function FeatureLogo({
  Icon,
  lead,
  accent,
  onInk = false,
  className,
}: {
  Icon: LucideIcon;
  lead: string;
  accent: string;
  onInk?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-lg font-extrabold leading-none", className)}>
      <span
        className="grid size-[1.6em] place-items-center rounded-[0.4em] bg-primary text-primary-foreground"
        aria-hidden="true"
      >
        <Icon className="size-[0.9em]" />
      </span>
      <span className={onInk ? "text-ink-foreground" : "text-foreground"}>
        {lead}
        <span className="text-primary">{accent}</span>
      </span>
    </span>
  );
}

export const MiniLeaguesLogo = (p: { onInk?: boolean; className?: string }) => (
  <FeatureLogo Icon={Medal} lead="Mini-" accent="Leagues" {...p} />
);
export const DuelsLogo = (p: { onInk?: boolean; className?: string }) => (
  <FeatureLogo Icon={Swords} lead="Community " accent="Duels" {...p} />
);
export const TipsterSupportLogo = (p: { onInk?: boolean; className?: string }) => (
  <FeatureLogo Icon={HeartHandshake} lead="Tipster " accent="Support" {...p} />
);
export const MessagesLogo = (p: { onInk?: boolean; className?: string }) => (
  <FeatureLogo Icon={MessageCircle} lead="Puntr " accent="Messages" {...p} />
);
