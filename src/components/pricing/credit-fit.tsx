import { useState } from "react";
import { useTranslation } from "react-i18next";

import { creditFit, FIT_MATCHES } from "@/lib/credit-fit";
import { PRO_MONTHLY_PRICE } from "@/lib/economics";
import { money } from "@/lib/format";
import { PRO_CREDITS } from "@/lib/plan-catalog";

/** Pick a number of matches, see which plan fits. */
export function CreditFitCard() {
  const { t } = useTranslation("pricing");
  const [matches, setMatches] = useState<number>(3);
  const fit = creditFit(matches);
  return (
    <section className="rounded-3xl bg-card p-5" aria-labelledby="credit-fit">
      <h2 id="credit-fit" className="text-[17px] font-bold">
        {t("fit.title")}
      </h2>
      <div role="group" aria-label={t("fit.label")} className="mt-3 grid grid-cols-4 gap-2">
        {FIT_MATCHES.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={n === matches}
            onClick={() => setMatches(n)}
            className={`h-14 rounded-2xl font-display text-xl font-extrabold transition-colors tnum focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              n === matches ? "bg-pitch text-white dark:bg-volt dark:text-volt-ink" : "bg-surface"
            }`}
          >
            {n === 9 ? "9+" : n}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground tnum">
        {t("fit.need", { count: fit.need })}
      </p>
      <div
        key={matches}
        aria-live="polite"
        className="puntr-rise mt-4 rounded-2xl bg-mint p-4 text-mint-ink"
      >
        <p className="text-sm">{t("fit.best")}</p>
        <p className="mt-0.5 font-display text-[22px] font-extrabold leading-tight tnum">
          {fit.pack
            ? t("fit.pack", { count: fit.pack.credits, price: money(fit.pack.price) })
            : t("fit.pro", { price: money(PRO_MONTHLY_PRICE) })}
        </p>
        <p className="mt-1 text-sm leading-relaxed tnum">
          {fit.pack
            ? t("fit.lasts", { count: fit.weeks })
            : t(fit.covered ? "fit.covers" : "fit.nearly", {
                count: PRO_CREDITS,
                price: money(fit.inPacks),
              })}
        </p>
      </div>
    </section>
  );
}
