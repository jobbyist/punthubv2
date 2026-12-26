import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { EmptyState } from "@/components/empty-state";
import { PolymarketMark } from "@/components/odds/odds-source";
import { Button } from "@/components/ui/button";
import { trackRange, type Side } from "@/lib/market/moves";
import { teamOf } from "@/lib/market/week";
import { cn } from "@/lib/utils";

/** "Marula Stars to win" or "A draw". */
export function useOutcome() {
  const { t } = useTranslation("market");
  return (match: { home: string; away: string }, side: Side) => {
    const team = teamOf(match, side);
    return team ? t("toWin", { team }) : t("draw");
  };
}

/** "Up 3 points". Going down is not a loss for anyone, so it is grey and never red. */
export function MoveTag({ points, className }: { points: number; className?: string }) {
  const { t } = useTranslation("market");
  return (
    <span
      className={cn(
        "shrink-0 rounded-xl px-2.5 py-1 text-[13px] font-bold",
        points > 0 ? "bg-mint text-mint-ink" : "bg-muted text-foreground",
        className,
      )}
    >
      {points > 0
        ? t("up", { count: points })
        : points < 0
          ? t("down", { count: -points })
          : t("level")}
    </span>
  );
}

/**
 * The shift itself: a ring where the chance started, a dot where it is now, and a tick for Puntr's own model, on a
 * stretch of the line wide enough to hold all three. The ends of the stretch are written beside it.
 */
export function MoveTrack({
  was,
  now,
  own,
  className,
}: {
  was: number;
  now: number;
  own?: number | null;
  className?: string;
}) {
  const { t } = useTranslation("market");
  const [from, to] = trackRange(own == null ? [was, now] : [was, now, own]);
  const at = (v: number) => `${((v - from) / (to - from)) * 100}%`;
  const tone = now >= was ? "bg-primary" : "bg-muted-foreground";
  return (
    <div
      className={cn("flex items-center gap-2.5 text-xs text-muted-foreground tnum", className)}
      role="img"
      aria-label={own == null ? t("track", { was, now }) : t("trackOwn", { was, now, own })}
    >
      <span className="w-8 shrink-0">{from}%</span>
      <span className="relative h-7 flex-1">
        <span className="absolute inset-x-0 top-2.5 h-2 rounded-full bg-muted" />
        {own != null && (
          <span
            className="absolute top-0.5 h-6 w-1 -translate-x-1/2 rounded-full bg-foreground"
            style={{ left: at(own) }}
          />
        )}
        <span
          className={cn("puntr-grow-x absolute top-2.5 h-2", tone)}
          style={{
            left: at(Math.min(was, now)),
            width: `${(Math.abs(now - was) / (to - from)) * 100}%`,
            transformOrigin: now >= was ? "left" : "right",
          }}
        />
        <span
          className={cn(
            "absolute top-1.5 size-4 -translate-x-1/2 rounded-full border-[3px] bg-card",
            now >= was ? "border-primary" : "border-muted-foreground",
          )}
          style={{ left: at(was) }}
        />
        <span
          className={cn("absolute top-[3px] size-[22px] -translate-x-1/2 rounded-full", tone)}
          style={{ left: at(now) }}
        />
      </span>
      <span className="w-8 shrink-0 text-right">{to}%</span>
    </div>
  );
}

/** Where the prices come from. Polymarket's logo is shown wherever its prices are, except on the sponsored series. */
export function MarketSource({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation("market");
  return (
    <p
      className={cn(
        "flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-center text-[13px] text-muted-foreground",
        className,
      )}
    >
      <span className="inline-flex items-center gap-2">
        {t("source")} <PolymarketMark />
      </span>
      {children && <span className="max-w-2xl">{children}</span>}
    </p>
  );
}

/** A white card with a heading, the building block of all three pages. */
export function Panel({
  title,
  action,
  children,
  className,
  id,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn("scroll-mt-28 space-y-4 rounded-[1.375rem] bg-card p-4 sm:p-6", className)}
    >
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[22px] leading-tight">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Plain question-and-answer notes under a page's main content. */
export function Notes({
  items,
  className,
}: {
  items: [ReactNode, ReactNode][];
  className?: string;
}) {
  return (
    <dl className={cn("grid gap-5", className)}>
      {items.map(([term, text], i) => (
        <div key={i} className="space-y-1.5">
          <dt className="font-bold">{term}</dt>
          <dd className="text-[15px] leading-normal text-muted-foreground">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What a visitor sees before a feature opens. */
export function OpeningSoon() {
  const { t } = useTranslation("market");
  return (
    <EmptyState
      art="radar"
      title={t("soon.title")}
      body={t("soon.body")}
      action={
        <Button asChild>
          <Link to="/discover">{t("soon.cta")}</Link>
        </Button>
      }
    />
  );
}

export const PanelSkeleton = ({ className }: { className?: string }) => (
  <div
    className={cn("h-64 animate-pulse rounded-[1.375rem] bg-muted", className)}
    aria-busy="true"
  />
);
