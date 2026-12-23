import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { RgNotice } from "@/components/rg-notice";
import { Button } from "@/components/ui/button";
import type { headT } from "@/lib/i18n/head";
import { SLIP_FAQ_KEYS, SLIP_STEP_KEYS } from "@/lib/feature-pages";

/** How it works, questions and the way to the sister tool. Shared by the two betslip landing pages. */
export function SlipFeatureSections({
  page,
  cost,
}: {
  page: "builderPage" | "converterPage";
  cost: number;
}) {
  const { t } = useTranslation("slips");
  return (
    <>
      <section aria-labelledby="slip-how" className="mt-12">
        <h2 id="slip-how" className="text-2xl sm:text-3xl">
          {t(`${page}.how`)}
        </h2>
        <ol className="mt-5 grid gap-3 md:grid-cols-3">
          {SLIP_STEP_KEYS.map((k) => (
            <li key={k} className="rounded-2xl bg-card p-5">
              <span className="grid size-10 place-items-center rounded-full bg-primary font-display text-lg font-extrabold text-primary-foreground">
                {k}
              </span>
              <h3 className="mt-4 text-lg font-bold">{t(`${page}.steps.${k}.title`)}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t(`${page}.steps.${k}.body`)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        <section aria-labelledby="slip-faq">
          <h2 id="slip-faq" className="text-2xl sm:text-3xl">
            {t(`${page}.faqTitle`)}
          </h2>
          <Accordion type="single" collapsible className="mt-4 rounded-2xl bg-card px-5">
            {SLIP_FAQ_KEYS.map((k, i) => (
              <AccordionItem
                key={k}
                value={k}
                className={i === SLIP_FAQ_KEYS.length - 1 ? "border-0" : ""}
              >
                <AccordionTrigger className="min-h-14 text-left text-base font-semibold">
                  {t(`${page}.faq.${k}.q`)}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {t(`${page}.faq.${k}.a`, { cost })}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
        <aside className="rounded-2xl bg-mint p-6 text-mint-ink">
          <h2 className="text-xl font-extrabold">{t(`${page}.other`)}</h2>
          <p className="mt-2 text-sm leading-relaxed">{t(`${page}.otherBody`)}</p>
          <Button asChild className="mt-5">
            <Link to={page === "builderPage" ? "/betslip-converter" : "/betslip-builder"}>
              {t(`${page}.otherCta`)} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        </aside>
      </div>
      <RgNotice variant="compact" className="mt-10" />
    </>
  );
}

/** FAQ structured data for search engines, from the same copy as the page. */
export function slipFaqJsonLd(
  t: ReturnType<typeof headT>,
  page: "builderPage" | "converterPage",
  cost: number,
): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: SLIP_FAQ_KEYS.map((k) => ({
      "@type": "Question",
      name: t(`${page}.faq.${k}.q`),
      acceptedAnswer: { "@type": "Answer", text: t(`${page}.faq.${k}.a`, { cost }) },
    })),
  });
}
