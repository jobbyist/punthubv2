import { PUNT_AI_FOUNDING_CREDIT_COST, PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";

import { Em } from "@/components/em";
import { PlanLimits } from "@/components/plan-limits";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { Stagger, StaggerItem } from "@/components/motion/kit";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { DEEP_STATS_CREDITS, SLIP_AI_CREDITS } from "@/lib/slips/limits";
import { money } from "@/lib/format";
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

const FOUNDING = ["f1", "f2", "f3"] as const;
const PRO = ["f1", "f7", "f2", "f8", "f5", "f6"] as const;

const PACKS = [
  ["starter", 25, 25],
  ["matchday", 60, 65],
  ["season", 120, 140],
] as const;

const USES = [
  ["matchWriteup", PUNT_AI_LIVE_CREDIT_COST],
  ["slip", SLIP_AI_CREDITS],
  ["deepStats", DEEP_STATS_CREDITS],
] as const;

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

      <section
        className="puntr-reveal card-surface mb-6 grid gap-5 border-primary/50 p-6 md:grid-cols-[1fr_auto] md:items-center"
        aria-labelledby="annual-pass-pricing"
      >
        <div>
          <span className="w-fit bg-primary-soft px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-primary">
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
            <span className="text-sm text-muted-foreground line-through">
              {t("annualPass.was")}
            </span>
            <span className="text-sm font-semibold text-primary">{t("annualPass.saving")}</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t("annualPass.fine")}</p>
        </div>
        <Button asChild size="lg" className="w-full md:w-auto">
          <a href="/join">{t("annualPass.cta")}</a>
        </Button>
      </section>
      <Stagger className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
        <StaggerItem className="h-full">
          <section
            className="card-surface card-interactive flex h-full flex-col p-6"
            aria-labelledby="founding-title"
          >
            <span className="w-fit bg-primary-soft px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-primary">
              {t("founding.badge")}
            </span>
            <h2 id="founding-title" className="mt-3 text-2xl">
              {t("founding.title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("founding.spots")}</p>
            <ul className="mt-5 space-y-3">
              {FOUNDING.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" /> {t(`founding.${f}`)}
                </li>
              ))}
            </ul>
            <Button className="mt-auto w-full sm:w-auto" asChild>
              <a href="/join">{t("founding.cta")}</a>
            </Button>
          </section>
        </StaggerItem>

        <StaggerItem className="h-full">
          <section
            className="card-surface card-interactive flex h-full flex-col p-6"
            aria-labelledby="payg-title"
          >
            <span className="w-fit bg-muted px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              {t("payg.badge")}
            </span>
            <h2 id="payg-title" className="mt-3 text-2xl">
              {t("payg.title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("payg.tagline")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t("payg.note")}</p>

            <p className="mt-5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {t("payg.packs")}
            </p>
            <ul className="mt-2 divide-y divide-border border border-border">
              {PACKS.map(([name, price, cr]) => (
                <li key={name} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span className="font-medium">{t(`payg.pack.${name}`)}</span>
                  <span className="tnum">
                    {money(price)} = {t("payg.pack.credits", { count: cr })}
                  </span>
                </li>
              ))}
            </ul>

            <p className="mt-5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {t("payg.uses")}
            </p>
            <ul className="mt-2 divide-y divide-border border border-border">
              {USES.map(([name, cost]) => (
                <li key={name} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>{t(`payg.use.${name}`)}</span>
                  <span className="tnum">{t("payg.use.cost", { count: cost })}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              {t("payg.foundingRate", { count: PUNT_AI_FOUNDING_CREDIT_COST })}
            </p>

            <p className="mt-5 text-sm font-semibold">{t("payg.alwaysFree")}</p>
            <BuyLink off={off} label={t("payg.cta")} offLabel={t("pro.ctaOff")} />
          </section>
        </StaggerItem>

        <StaggerItem className="h-full md:col-span-2 2xl:col-span-1">
          <section
            className="card-surface card-interactive flex h-full flex-col border-primary p-6"
            aria-labelledby="pro-title"
          >
            <span className="w-fit bg-muted px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              {t("pro.badge")}
            </span>
            <h2 id="pro-title" className="mt-3 text-2xl">
              {t("pro.title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("pro.tagline")}</p>
            <p className="mt-4 font-display text-2xl font-extrabold tnum">
              {t("pro.price", { price: money(PRO_MONTHLY_RAND) })}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{t("pro.note")}</p>
            <ul className="mt-5 space-y-3">
              {PRO.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>
                    <Trans t={t} i18nKey={`pro.${f}`} components={{ 1: <Em /> }} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-xs font-semibold">{t("pro.fine")}</p>
            <BuyLink off={off} label={t("pro.cta")} offLabel={t("pro.ctaOff")} />
          </section>
        </StaggerItem>
      </Stagger>

      <PlanLimits full className="mt-6" />

      <p className="mt-6 border border-border bg-primary-soft/50 p-4 text-sm font-semibold">
        {t("never")}
      </p>

      <section className="mt-5 flex flex-wrap items-center gap-4 border border-border p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-primary">
            {t("referral.eyebrow")}
          </p>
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
        <Accordion type="single" collapsible className="mt-4 border border-border px-4">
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
      <Button className="mt-6 w-full sm:w-auto" disabled>
        {offLabel}
      </Button>
    );
  return (
    <Button className="mt-6 w-full sm:w-auto" asChild>
      <Link to="/wallet">{label}</Link>
    </Button>
  );
}
