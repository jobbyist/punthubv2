import { createFileRoute, Link } from "@tanstack/react-router";
import { Camera, ClipboardPaste, Keyboard } from "lucide-react";
import { useTranslation } from "react-i18next";

import {
  FeatureHero,
  featureHeroPrimary,
  featureHeroSecondary,
} from "@/components/feature/feature-hero";
import { BetslipConverterLogo } from "@/components/feature/feature-logo";
import { AppShell } from "@/components/layout/app-shell";
import { useSession } from "@/components/session";
import { ConverterGraphic } from "@/components/slips/feature-graphics";
import { SlipFeatureSections, slipFaqJsonLd } from "@/components/slips/slip-feature-sections";
import { headT } from "@/lib/i18n/head";
import { SLIP_AI_CREDITS } from "@/lib/slips/limits";

const URL = "https://puntr.co.za/betslip-converter";

export const Route = createFileRoute("/betslip-converter")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "slips");
    return {
      links: [{ rel: "canonical", href: URL }],
      meta: [
        { title: t("converterPage.metaTitle") },
        { name: "description", content: t("converterPage.metaDesc") },
        { property: "og:title", content: t("converterPage.metaTitle") },
        { property: "og:description", content: t("converterPage.metaDesc") },
        { property: "og:url", content: URL },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: slipFaqJsonLd(t, "converterPage", SLIP_AI_CREDITS),
        },
      ],
    };
  },
  component: BetslipConverterPage,
});

const WAYS = [
  { key: "image", icon: Camera },
  { key: "text", icon: ClipboardPaste },
  { key: "manual", icon: Keyboard },
] as const;

function BetslipConverterPage() {
  const { t } = useTranslation("slips");
  const { user } = useSession();
  return (
    <AppShell>
      <FeatureHero
        logo={<BetslipConverterLogo onInk />}
        title={t("converterPage.title")}
        lead={t("converterPage.lead")}
        actions={
          <>
            {user ? (
              <Link to="/slips" search={{ tab: "new" }} className={featureHeroPrimary}>
                {t("converterPage.start")}
              </Link>
            ) : (
              <Link
                to="/join"
                search={{ mode: "create", next: "/slips?tab=new" }}
                className={featureHeroPrimary}
              >
                {t("converterPage.start")}
              </Link>
            )}
            <Link to="/slips" className={featureHeroSecondary}>
              {t(user ? "converterPage.mine" : "tabs.community")}
            </Link>
          </>
        }
        facts={[
          { key: "ways", value: t("converterPage.f1v"), label: t("converterPage.f1") },
          { key: "private", value: t("converterPage.f2v"), label: t("converterPage.f2") },
          { key: "free", value: t("converterPage.f3v"), label: t("converterPage.f3") },
        ]}
        aside={<ConverterGraphic />}
      />
      <section aria-labelledby="ways-title">
        <h2 id="ways-title" className="text-2xl sm:text-3xl">
          {t("source.title")}
        </h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-3">
          {WAYS.map(({ key, icon: Icon }) => (
            <li key={key} className="flex items-start gap-4 rounded-2xl bg-card p-5">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <Icon className="size-6" aria-hidden />
              </span>
              <div>
                <h3 className="text-lg font-bold">{t(`source.${key}`)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {t(`source.${key}Hint`)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <SlipFeatureSections page="converterPage" cost={SLIP_AI_CREDITS} />
    </AppShell>
  );
}
