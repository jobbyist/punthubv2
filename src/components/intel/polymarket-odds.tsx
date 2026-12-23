import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { pct, odds } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isPolymarketCompetitionEligible } from "@/lib/polymarket";

export interface PolymarketOutcomePrice {
  /** Decimal-equivalent price, calculated as 1 / implied probability. */
  decimalEquivalent: number;
  /** Raw implied probability represented by the selected market price. */
  impliedProbability: number;
  bidAskRange?: { bid: number; ask: number };
}

export interface PolymarketComparison {
  status: "available" | "indicative" | "stale" | "illiquid" | "unavailable";
  outcomes: {
    home: PolymarketOutcomePrice | null;
    draw: PolymarketOutcomePrice | null;
    away: PolymarketOutcomePrice | null;
  };
  updatedAt?: string | null;
}

const POLYMARKET_LOGO =
  "https://hucjuekhitjuygcoomhw.supabase.co/storage/v1/object/public/puntr-fantasy-arena-public/fantasy-arena/commercial/IMG_3257.webp";

const DEMO_COMPARISON: PolymarketComparison = {
  status: "available",
  outcomes: {
    home: { decimalEquivalent: 2, impliedProbability: 0.5 },
    draw: { decimalEquivalent: 3.33, impliedProbability: 0.3 },
    away: { decimalEquivalent: 5, impliedProbability: 0.2 },
  },
};

function validPrice(
  value: PolymarketOutcomePrice | null | undefined,
): value is PolymarketOutcomePrice {
  return Boolean(
    value &&
    Number.isFinite(value.decimalEquivalent) &&
    value.decimalEquivalent > 1 &&
    Number.isFinite(value.impliedProbability) &&
    value.impliedProbability > 0 &&
    value.impliedProbability <= 1,
  );
}

export function PolymarketOddsPanel({
  homeTeam,
  awayTeam,
  competition,
  comparison = null,
}: {
  homeTeam: string;
  awayTeam: string;
  competition: string;
  comparison?: PolymarketComparison | null;
}) {
  const { t } = useTranslation("intel");
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setDemoMode(
      import.meta.env.DEV &&
        (params.get("polymarketPreview") === "1" || window.location.hash === "#polymarket-preview"),
    );
  }, []);

  if (!isPolymarketCompetitionEligible(competition)) return null;

  const displayed = comparison ?? (demoMode ? DEMO_COMPARISON : null);
  const rows = [
    { key: "home", label: homeTeam, value: displayed?.outcomes.home },
    { key: "draw", label: t("polymarket.draw"), value: displayed?.outcomes.draw },
    { key: "away", label: awayTeam, value: displayed?.outcomes.away },
  ] as const;
  const marketAvailable =
    (displayed?.status === "available" || displayed?.status === "indicative") &&
    rows.every((row) => validPrice(row.value));
  const statusCopy =
    displayed?.status === "stale"
      ? t("polymarket.stale")
      : displayed?.status === "indicative"
        ? t("polymarket.indicative")
        : displayed?.status === "illiquid"
          ? t("polymarket.illiquid")
          : marketAvailable
            ? t("polymarket.available")
            : t("polymarket.unavailable");
  const attributionLabel =
    demoMode && !comparison
      ? t("polymarket.attributionPreview")
      : marketAvailable
        ? t("polymarket.attribution")
        : t("polymarket.marketSource");
  const updatedAt = displayed?.updatedAt
    ? new Date(displayed.updatedAt).toLocaleTimeString("en-ZA", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Johannesburg",
      })
    : null;

  return (
    <section
      aria-label={t("polymarket.title")}
      className="rounded-xl border border-border bg-card/60 p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-bold">{t("polymarket.title")}</h4>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">
              1X2
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">{t("polymarket.subtitle")}</p>
        </div>
        {demoMode && !comparison && (
          <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">
            {t("polymarket.demo")}
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_4.5rem_5rem] items-center gap-x-2">
        <span className="pb-2 text-xs font-semibold text-muted-foreground">
          {t("polymarket.outcome")}
        </span>
        <span className="pb-2 text-right text-xs font-semibold text-muted-foreground">
          {t("polymarket.decimal")}
        </span>
        <span className="pb-2 text-right text-xs font-semibold text-muted-foreground">
          {t("polymarket.probability")}
        </span>
        {rows.map((row) => {
          const value = marketAvailable && validPrice(row.value) ? row.value : null;
          const valid = validPrice(value);
          return (
            <div
              key={row.key}
              className="col-span-3 grid grid-cols-subgrid items-center border-t border-border/70 py-2.5"
            >
              <span className="min-w-0 truncate pr-1 text-xs font-semibold text-foreground">
                {row.label}
                {validPrice(row.value) && row.value.bidAskRange && (
                  <span className="mt-0.5 block text-[9px] font-normal text-muted-foreground">
                    {t("polymarket.bidAskRange", {
                      bid: pct(row.value.bidAskRange.bid, 1),
                      ask: pct(row.value.bidAskRange.ask, 1),
                    })}
                  </span>
                )}
              </span>
              <span className="text-right font-display text-sm font-extrabold tabular-nums">
                {valid ? odds(value.decimalEquivalent) : "—"}
              </span>
              <span className="text-right text-xs font-semibold tabular-nums text-muted-foreground">
                {valid ? pct(value.impliedProbability, 1) : "—"}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
        {displayed?.status === "indicative"
          ? t("polymarket.indicativeMethod")
          : t("polymarket.method")}
      </p>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <p
          className={cn(
            "max-w-[18rem] text-[10px] leading-relaxed text-muted-foreground",
            (displayed?.status === "stale" || displayed?.status === "indicative") &&
              "text-amber-600 dark:text-amber-400",
          )}
          role="status"
        >
          {demoMode && !comparison ? t("polymarket.demoNotice") : statusCopy}
          {updatedAt && (
            <span className="mt-1 block">{t("polymarket.updatedAt", { time: updatedAt })}</span>
          )}
        </p>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground">{attributionLabel}</span>
          <img
            src={POLYMARKET_LOGO}
            alt="Polymarket"
            className="h-4 max-w-[5.5rem] object-contain"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>
    </section>
  );
}
