import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { FeatureHero } from "@/components/feature/feature-hero";
import { MessagesLogo } from "@/components/feature/feature-logo";
import { AppShell } from "@/components/layout/app-shell";
import { ConversationList } from "@/components/messages/conversation-list";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { fetchDmPlatformStatus, type DmPlatformStatus } from "@/lib/direct-messages";
import { headT } from "@/lib/i18n/head";

export const Route = createFileRoute("/messages/")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "messages");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/messages" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { name: "robots", content: "noindex, nofollow" },
      ],
    };
  },
  component: MessagesPage,
});

function MessagesPage() {
  const { t } = useTranslation("messages");
  const { user, loading } = useSession();
  const [platform, setPlatform] = useState<DmPlatformStatus | null>(null);

  useEffect(() => {
    fetchDmPlatformStatus().then(setPlatform);
  }, []);

  return (
    <AppShell>
      <FeatureHero
        logo={<MessagesLogo onInk className="text-2xl sm:text-3xl" />}
        title={t("hero.title")}
        lead={t("hero.lead")}
        actions={
          user ? (
            <Button asChild variant="secondary" className="min-h-11 rounded-full">
              <Link to="/account/privacy" hash="messages">
                {t("settingsLink")}
              </Link>
            </Button>
          ) : undefined
        }
      />
      <div className="mx-auto max-w-2xl">
        {loading || platform === null ? (
          <div className="puntr-shimmer h-40 rounded-2xl" aria-busy="true" />
        ) : !user ? (
          <p className="card-surface p-5 text-sm text-muted-foreground">{t("signIn")}</p>
        ) : !platform.enabled ? (
          <div className="card-surface p-5">
            <h2 className="text-lg">{t("off.title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("off.body")}</p>
          </div>
        ) : (
          <ConversationList />
        )}
      </div>
      <RgNotice className="mt-8" />
    </AppShell>
  );
}
