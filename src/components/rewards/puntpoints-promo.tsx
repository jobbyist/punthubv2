import { Link } from "@tanstack/react-router";
import { ArrowRight, Gift, Star, Ticket } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PuntPointsLogo } from "@/components/rewards/puntpoints-logo";
import { cn } from "@/lib/utils";

/**
 * The PuntPoints feature banner for the homepage, Matchday Hub and rewards pages. A loyalty scheme: points reward
 * activity, never results, are redeemed only for vouchers, sponsored rewards and perks, and have no cash value.
 * No bookmaker link and no sponsored unit here.
 */
export function PuntPointsPromo({ className }: { className?: string }) {
  const { t } = useTranslation("rewards");
  const steps = [
    { key: "earn", Icon: Star },
    { key: "redeem", Icon: Gift },
    { key: "fair", Icon: Ticket },
  ] as const;
  return (
    <section
      className={cn("relative overflow-hidden bg-ink p-5 text-ink-foreground sm:p-8", className)}
      aria-label={t("promo.aria")}
    >
      <svg
        viewBox="0 0 200 200"
        className="pointer-events-none absolute -right-12 -top-10 size-56 text-primary opacity-30"
        aria-hidden="true"
      >
        <g fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="100" cy="100" r="90" />
          <circle cx="100" cy="100" r="60" />
          <circle cx="100" cy="100" r="30" />
        </g>
      </svg>
      <div className="relative max-w-2xl">
        <PuntPointsLogo onInk />
        <h2 className="mt-3 text-2xl">{t("promo.title")}</h2>
        <p className="mt-2 text-sm text-ink-foreground/80">{t("promo.body")}</p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-3">
          {steps.map(({ key, Icon }) => (
            <li key={key} className="flex items-start gap-2 border border-ink-foreground/20 p-3 text-xs">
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
            to="/rewards"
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
