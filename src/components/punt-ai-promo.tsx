import { Link } from "@tanstack/react-router";
import { BrainCircuit } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PuntAiLogo } from "@/components/punt-ai-logo";
import { usePuntAiAvailable } from "@/hooks/use-punt-ai-available";
import { openPuntAi } from "@/lib/punt-ai-events";

/** The PUNT AI card on the homepage and its own page. Renders nothing while PUNT AI is switched off. */
export function PuntAiPromo({ learnMore = true }: { learnMore?: boolean }) {
  const { t } = useTranslation("punt-ai");
  const available = usePuntAiAvailable();
  if (!available) return null;
  return (
    <section className="relative overflow-hidden bg-ink p-5 text-ink-foreground sm:p-8">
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
      <div className="relative max-w-xl">
        <span className="bg-primary px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-primary-foreground">
          {t("promo.new")}
        </span>
        <div className="mt-3">
          <PuntAiLogo onInk />
        </div>
        <h2 className="mt-3 text-2xl">{t("promo.title")}</h2>
        <p className="mt-2 text-sm text-ink-foreground/80">{t("promo.body")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openPuntAi()}
            className="inline-flex items-center gap-2 bg-primary px-5 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90"
          >
            {t("promo.try")}
            <BrainCircuit className="size-4" aria-hidden="true" />
          </button>
          {learnMore && (
            <Link
              to="/punt-ai"
              className="border border-ink-foreground/40 px-5 py-3 text-sm font-bold hover:border-primary"
            >
              {t("promo.more")}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
