import { Link, useLocation } from "@tanstack/react-router";
import "@/components/punt-feature-experience.css";
import { ArrowRight, Layers, Lock, Search } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import {
  FeatureCard,
  featureBadgeClass,
  featurePrimaryClass,
} from "@/components/home/feature-card";
import { PuntPicksLogo } from "@/components/puntpicks/puntpicks-logo";
import { usePuntPicksPublic } from "@/hooks/use-puntpicks-public";
import { usePuntPicksStatus } from "@/hooks/use-puntpicks-status";
import { trackEvent } from "@/lib/analytics";
import { routeSurface } from "@/lib/analytics-events";
import { puntPicksIsNew } from "@/lib/puntpicks";
import { cn } from "@/lib/utils";

/**
 * The PuntPicks feature banner for the homepage, Pricing, Tools and PUNT AI pages. Renders nothing while PuntPicks is
 * switched off, and nothing for a member who cannot use it (on a break or restricted). No countdown, no bookmaker
 * link, no sponsored unit: the call to action only opens the PuntPicks page.
 */
export function PuntPicksPromo({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { t } = useTranslation("puntpicks");
  const on = usePuntPicksPublic();
  const status = usePuntPicksStatus();
  const surface = routeSurface(useLocation().pathname);
  const shown = on && status?.state !== "blocked";
  useEffect(() => {
    if (shown) trackEvent("puntpicks_promo_viewed", { surface });
  }, [shown, surface]);
  if (!shown) return null;
  const steps = [
    { key: "choose", Icon: Layers },
    { key: "research", Icon: Search },
    { key: "lock", Icon: Lock },
  ] as const;
  if (compact) {
    return (
      <FeatureCard
        className={cn("puntpicks-promo-card", className)}
        ariaLabel={t("promo.aria")}
        logo={<PuntPicksLogo />}
        badge={puntPicksIsNew() ? <span className={featureBadgeClass}>{t("new")}</span> : undefined}
        title={t("promo.title")}
        body={t("promo.body")}
        steps={steps.map(({ key, Icon }) => ({ key, Icon, label: t(`promo.steps.${key}.title`) }))}
        primary={
          <Link
            to="/puntpicks"
            onClick={() => trackEvent("puntpicks_promo_clicked", { surface })}
            className={featurePrimaryClass}
          >
            {t("promo.cta")} <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        }
        note={t("promo.note")}
      />
    );
  }
  return (
    <section
      className={cn(
        "puntpicks-promo-card relative overflow-hidden rounded-2xl border border-border/60 bg-ink p-5 text-ink-foreground shadow-[0_18px_55px_-38px_rgba(0,220,110,0.5)] sm:p-8",
        className,
      )}
      aria-label={t("promo.aria")}
    >
      <svg
        viewBox="0 0 200 200"
        className="pointer-events-none absolute -right-12 -top-10 size-56 text-primary opacity-30"
        aria-hidden="true"
      >
        <g fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="100" cy="100" r="90" />
          <circle cx="100" cy="100" r="40" />
          <path d="M100 10v180" />
        </g>
      </svg>
      <div className="relative max-w-2xl">
        {puntPicksIsNew() && (
          <span className="bg-primary px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-primary-foreground">
            {t("new")}
          </span>
        )}
        <div className="mt-3">
          <PuntPicksLogo onInk />
        </div>
        <h2 className="mt-3 text-2xl">{t("promo.title")}</h2>
        <p className="mt-2 text-sm text-ink-foreground/80">{t("promo.body")}</p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-3">
          {steps.map(({ key, Icon }) => (
            <li
              key={key}
              className="flex items-start gap-2 border border-ink-foreground/20 p-3 text-xs"
            >
              <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                <span className="block font-bold">{t(`promo.steps.${key}.title`)}</span>
                <span className="block text-ink-foreground/70">{t(`promo.steps.${key}.body`)}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link
            to="/puntpicks"
            onClick={() => trackEvent("puntpicks_promo_clicked", { surface })}
            className="inline-flex items-center gap-2 bg-primary px-5 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90"
          >
            {t("promo.cta")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <span className="text-xs text-ink-foreground/70">{t("promo.note")}</span>
        </div>
      </div>
    </section>
  );
}
