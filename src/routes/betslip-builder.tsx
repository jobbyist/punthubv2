import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import {
  FeatureHero,
  featureHeroPrimary,
  featureHeroSecondary,
} from "@/components/feature/feature-hero";
import { BetslipBuilderLogo } from "@/components/feature/feature-logo";
import { AppShell } from "@/components/layout/app-shell";
import { BuilderBoard } from "@/components/slips/builder-board";
import { BuilderGraphic } from "@/components/slips/feature-graphics";
import { SlipFeatureSections, slipFaqJsonLd } from "@/components/slips/slip-feature-sections";
import { headT } from "@/lib/i18n/head";
import { BUILDER } from "@/lib/slips/builder";

const URL = "https://puntr.co.za/betslip-builder";

export const Route = createFileRoute("/betslip-builder")({
  validateSearch: (s: Record<string, unknown>): { fixture?: string } =>
    typeof s["fixture"] === "string" && /^[0-9a-f-]{36}$/i.test(s["fixture"])
      ? { fixture: s["fixture"] }
      : {},
  head: ({ match }) => {
    const t = headT(match.context.locale, "slips");
    return {
      links: [{ rel: "canonical", href: URL }],
      meta: [
        { title: t("builderPage.metaTitle") },
        { name: "description", content: t("builderPage.metaDesc") },
        { property: "og:title", content: t("builderPage.metaTitle") },
        { property: "og:description", content: t("builderPage.metaDesc") },
        { property: "og:url", content: URL },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: slipFaqJsonLd(t, "builderPage", BUILDER.credits),
        },
      ],
    };
  },
  component: BetslipBuilderPage,
});

function BetslipBuilderPage() {
  const { t } = useTranslation("slips");
  const { fixture } = Route.useSearch();
  return (
    <AppShell>
      <FeatureHero
        logo={<BetslipBuilderLogo onInk />}
        title={t("builderPage.title")}
        lead={t("builderPage.lead")}
        actions={
          <>
            <a href="#build" className={featureHeroPrimary}>
              {t("builderPage.start")}
            </a>
            <a href="#slip-how" className={featureHeroSecondary}>
              {t("builderPage.how")}
            </a>
          </>
        }
        facts={[
          { key: "legs", value: t("builderPage.f1v"), label: t("builderPage.f1") },
          { key: "markets", value: t("builderPage.f2v"), label: t("builderPage.f2") },
          { key: "free", value: t("builderPage.f3v"), label: t("builderPage.f3") },
        ]}
        aside={<BuilderGraphic />}
      />
      <section id="build" aria-labelledby="build-title" className="scroll-mt-24">
        <h2 id="build-title" className="mb-4 text-2xl sm:text-3xl">
          {t("builder.boardTitle")}
        </h2>
        <BuilderBoard fixtureId={fixture} />
      </section>
      <SlipFeatureSections page="builderPage" cost={BUILDER.credits} />
    </AppShell>
  );
}
