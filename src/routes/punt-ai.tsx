import { createFileRoute, Link } from "@tanstack/react-router";
import { PslHubBanner } from "@/components/competitions/psl-hub-banner";
import { CircleCheck, Eye, Search, Shirt } from "lucide-react";
import { useTranslation } from "react-i18next";

import { FeatureHero } from "@/components/feature/feature-hero";
import { AppShell } from "@/components/layout/app-shell";
import { PuntAiLogo } from "@/components/punt-ai-logo";
import { PuntAiPromo } from "@/components/punt-ai-promo";
import { PuntPicksPromo } from "@/components/puntpicks/puntpicks-promo";
import { RgNotice } from "@/components/rg-notice";
import { usePuntAiAvailability } from "@/hooks/use-punt-ai-available";
import { PUNT_AI_LIVE_CREDIT_COST } from "@/lib/punt-ai.logic";

export const Route = createFileRoute("/punt-ai")({
  head: () => {
    const description =
      "PUNT AI is Puntr's football assistant: cited research on matches, team news and form. No tips. 18+.";
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/punt-ai" }],
      meta: [
        { title: "PUNT AI | Puntr" },
        { name: "description", content: description },
        { property: "og:title", content: "PUNT AI | Puntr" },
        { property: "og:description", content: description },
      ],
    };
  },
  component: PuntAiPage,
});

const FEATURES = [
  { key: "research", Icon: Search },
  { key: "sources", Icon: CircleCheck },
  { key: "matches", Icon: Shirt },
  { key: "yours", Icon: Eye },
] as const;

function PuntAiPage() {
  const { t } = useTranslation("punt-ai");
  const available = usePuntAiAvailability();
  return (
    <AppShell>
      <FeatureHero
        logo={<PuntAiLogo onInk size="lg" />}
        title={t("page.heroTitle")}
        lead={t("page.heroLead")}
      />
      <PslHubBanner placement="punt_ai" className="mt-6" />
      <div className="mt-6">
        {available === false ? (
          <p className="rounded-xl border border-border bg-muted p-4 text-sm">{t("page.off")}</p>
        ) : available ? (
          <PuntAiPromo learnMore={false} />
        ) : null}
      </div>
      <PuntPicksPromo className="mt-6" />
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {FEATURES.map(({ key, Icon }) => (
          <li key={key} className="card-surface p-4">
            <Icon className="size-5 text-primary" aria-hidden="true" />
            <h2 className="mt-2 text-base">{t(`page.feature.${key}.title`)}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t(`page.feature.${key}.body`)}</p>
          </li>
        ))}
      </ul>
      <section className="mt-6 border-l-4 border-primary pl-4">
        <h2 className="text-lg">{t("page.costTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("page.cost", { count: PUNT_AI_LIVE_CREDIT_COST })}
        </p>
        <Link to="/pricing" className="mt-2 inline-block text-sm font-bold text-primary">
          {t("page.pricing")}
        </Link>
      </section>
      <section className="mt-6 border-l-4 border-ink pl-4">
        <h2 className="text-lg">{t("page.dataTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("page.data")}</p>
        <a href="/privacy" className="mt-2 inline-block text-sm underline">
          {t("page.privacy")}
        </a>
      </section>
      <RgNotice variant="compact" className="mt-6" />
    </AppShell>
  );
}
