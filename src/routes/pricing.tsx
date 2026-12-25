import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

import { AnnualPassClaim } from "@/components/annual-pass-claim";
import { PlanFeatures } from "@/components/plan-features";
import { PlanLimits } from "@/components/plan-limits";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { CreditFitCard } from "@/components/pricing/credit-fit";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { PACKS } from "@/lib/economics";
import { money } from "@/lib/format";
import { PAST_MEETINGS_CREDITS, PRO_CREDITS, PUNTPICKS_CREDITS } from "@/lib/plan-catalog";
import { PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";
import { BUILDER } from "@/lib/slips/builder";
import { SLIP_AI_CREDITS } from "@/lib/slips/limits";
import { openTopUp } from "@/lib/topup";
import { PuntPicksPromo } from "@/components/puntpicks/puntpicks-promo";
import { useAsync } from "@/hooks/use-async";
import { getPaymentsStatus } from "@/lib/payments.functions";
import { headT } from "@/lib/i18n/head";

export const Route = createFileRoute("/pricing")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "pricing");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/pricing" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.ogTitle") },
        { property: "og:description", content: t("meta.ogDescription") },
      ],
    };
  },
  component: Pricing,
});

const FAQS = ["1", "2", "3", "4", "5"] as const;

/** Puntr Pro is R99 per month. Checkout happens in the member's wallet; the server decides if it is on sale. */
export const PRO_MONTHLY_RAND = 99;

function Pricing() {
  const { t } = useTranslation("pricing");
  const payments = useAsync(() => getPaymentsStatus(), []);
  const off = payments.data?.enabled === false;
  return (
    <AppShell>
      <PageHeading art="coins" title={t("title")} subtitle={t("subtitle")} />
      <div className="grid gap-4 md:grid-cols-2">
        <CreditFitCard />
        <section className="stage flex flex-col rounded-3xl p-5" aria-labelledby="pro-title">
          <div className="flex items-end justify-between gap-3">
            <h2 id="pro-title" className="font-display text-2xl font-extrabold">
              {t("pro.title")}
            </h2>
            <p className="text-sm text-muted-foreground">
              <b className="font-display text-[28px] font-extrabold text-foreground tnum">
                {money(PRO_MONTHLY_RAND)}
              </b>{" "}
              {t("pro.month")}
            </p>
          </div>
          <ul className="mt-4 space-y-2.5 text-[15px] leading-snug">
            {(["credits", "stats", "ads", "support"] as const).map((k) => (
              <li key={k} className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-volt" aria-hidden />
                {t(`pro.gets.${k}`, { count: PRO_CREDITS })}
              </li>
            ))}
          </ul>
          <div className="mt-auto">
            <BuyLink off={off} label={t("pro.cta")} offLabel={t("pro.ctaOff")} />
          </div>
        </section>
      </div>

      <section className="mt-4 rounded-3xl bg-card p-5" aria-labelledby="payg-title">
        <h2 id="payg-title" className="text-[17px] font-bold">
          {t("payg.or")}
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {PACKS.map((p) => (
            <button
              key={p.name}
              type="button"
              disabled={off}
              onClick={() => openTopUp({ placement: "pricing", pack: p.name })}
              className="flex h-21 flex-col items-center justify-center gap-0.5 rounded-2xl border border-border transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <b className="font-display text-xl font-extrabold tnum">{money(p.price)}</b>
              <span className="text-sm tnum">{t("payg.pack.credits", { count: p.credits })}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground tnum">
          {t("payg.prices", {
            answer: PUNT_AI_LIVE_CREDIT_COST,
            meetings: PAST_MEETINGS_CREDITS,
            photo: SLIP_AI_CREDITS,
            analysis: BUILDER.credits,
            quick: PUNTPICKS_CREDITS.quick,
            deep: PUNTPICKS_CREDITS.deep,
          })}
        </p>
        <p className="mt-2 text-sm font-semibold">{t("payg.alwaysFree")}</p>
      </section>

      <section
        className="puntr-reveal mt-4 grid gap-5 rounded-3xl bg-card p-5 md:grid-cols-[1fr_auto] md:items-center"
        aria-labelledby="annual-pass-pricing"
      >
        <div>
          <span className="rounded-full w-fit bg-primary-soft px-2 py-1 text-xs font-bold text-primary">
            {t("annualPass.badge")}
          </span>
          <h2 id="annual-pass-pricing" className="mt-3 text-2xl">
            {t("annualPass.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("annualPass.description")}</p>
          <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-3xl font-extrabold tnum">
              {t("annualPass.price")}
            </span>
            <span className="text-sm text-muted-foreground">{t("annualPass.was")}</span>
            <span className="text-sm font-semibold text-primary">{t("annualPass.saving")}</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t("annualPass.fine")}</p>
        </div>
        <Button asChild size="lg" className="w-full md:w-auto">
          <a
            href="#annual-pass"
            onClick={() => trackEvent("annual_pass_cta_clicked", { surface: "pricing" })}
          >
            {t("annualPass.cta")}
          </a>
        </Button>
      </section>
      <details className="group mt-4 rounded-3xl bg-card px-5">
        <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 text-[17px] font-bold [&::-webkit-details-marker]:hidden">
          {t("pro.all")}
          <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="pb-5">
          <PlanFeatures plan="pro" />
          <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground">
            {t("pro.note")} {t("pro.fine")}
          </p>
        </div>
      </details>

      <PlanLimits link={false} className="mt-4" />

      <AnnualPassClaim />

      <p className="rounded-2xl mt-6 border border-border bg-primary-soft/50 p-4 text-sm font-semibold">
        {t("never")}
      </p>

      <PuntPicksPromo className="mt-6" />

      <section className="mt-5 flex flex-wrap items-center gap-4 rounded-3xl bg-card p-5 sm:p-6">
        <div className="min-w-[min(100%,14rem)] flex-1">
          <p className="text-xs font-extrabold text-primary">{t("referral.eyebrow")}</p>
          <h2 className="mt-1 text-lg font-bold">{t("referral.title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("referral.body")}</p>
        </div>
        <Button asChild variant="outline">
          <a href="/referrals">{t("referral.cta")}</a>
        </Button>
      </section>

      <section className="puntr-reveal mt-10" aria-labelledby="pricing-faq">
        <h2 id="pricing-faq" className="text-xl">
          {t("faq.title")}
        </h2>
        <Accordion type="single" collapsible className="mt-4 rounded-3xl bg-card px-5">
          {FAQS.map((n) => (
            <AccordionItem key={n} value={`faq-${n}`}>
              <AccordionTrigger className="text-left text-sm font-semibold">
                {t(`faq.q${n}`)}
              </AccordionTrigger>
              <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                {t(`faq.a${n}`)}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </AppShell>
  );
}

/** Both paid options are bought in the wallet, which asks signed-out visitors to sign in first. */
function BuyLink({ off, label, offLabel }: { off: boolean; label: string; offLabel: string }) {
  if (off)
    return (
      <Button size="lg" className="mt-5 w-full" disabled>
        {offLabel}
      </Button>
    );
  return (
    <Button size="lg" className="mt-5 w-full" asChild>
      <Link to="/wallet">{label}</Link>
    </Button>
  );
}
