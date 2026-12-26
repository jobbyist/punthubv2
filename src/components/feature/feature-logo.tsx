import type { ComponentType } from "react";
import {
  ArrowLeftRight,
  Flag,
  HeartHandshake,
  Medal,
  MessageCircle,
  Scale,
  Swords,
} from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The feature wordmark family: a rounded green mark holding the feature's icon, then the name in Montserrat with the
 * second part in green. PuntPicks and PuntPoints keep their own components (same shape); this one draws the marks
 * for Mini-Leagues, Duels, Tipster Support, the Betslip Builder and the Betslip Converter so every feature page carries a logo.
 */
export function FeatureLogo({
  Icon,
  lead,
  accent,
  onInk = false,
  className,
}: {
  Icon: ComponentType<{ className?: string }>;
  lead: string;
  accent: string;
  onInk?: boolean | undefined;
  className?: string | undefined;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-display text-lg font-extrabold leading-none",
        className,
      )}
    >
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

/** The three features that read the market's prices (owner approved the designs, 26 Dec 2026). */
export const MarketMovesLogo = (p: { onInk?: boolean; className?: string }) => (
  <FeatureLogo Icon={ArrowLeftRight} lead="Market " accent="Moves" {...p} />
);
export const BeatTheMarketLogo = (p: { onInk?: boolean; className?: string }) => (
  <FeatureLogo Icon={Flag} lead="Beat the " accent="market" {...p} />
);
export const PuntrVMarketLogo = (p: { onInk?: boolean; className?: string }) => (
  <FeatureLogo Icon={Scale} lead="Puntr v " accent="the market" {...p} />
);

/** A torn-off slip gaining a line: the Betslip Builder. */
export function BetslipBuilderMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 4.2C4 3 5 2 6.2 2h8.6C16 2 17 3 17 4.2V11M4 4.2V21l2.2-1.6L8.4 21l2.1-1.6 1.5 1.1"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.8 7h5.4M7.8 11.2h3.4"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M18 14v7M14.5 17.5h7"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The same slip, turned round into a tick: the Betslip Converter. */
export function BetslipConverterMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 4.2C4 3 5 2 6.2 2h8.6C16 2 17 3 17 4.2v5.3M4 4.2V21l2.2-1.6L8.4 21"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M7.8 7h5.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M8 13h8.4m0 0-2.6-2.6M16.4 13l-2.6 2.6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m13.4 20 2.2 2 5-5.2"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const BetslipBuilderLogo = (p: { onInk?: boolean; className?: string }) => (
  <FeatureLogo Icon={BetslipBuilderMark} lead="Betslip " accent="Builder" {...p} />
);
export const BetslipConverterLogo = (p: { onInk?: boolean; className?: string }) => (
  <FeatureLogo Icon={BetslipConverterMark} lead="Betslip " accent="Converter" {...p} />
);
