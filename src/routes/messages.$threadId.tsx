import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { FeatureHero } from "@/components/feature/feature-hero";
import { MessagesLogo } from "@/components/feature/feature-logo";
import { AppShell } from "@/components/layout/app-shell";
import { ThreadView } from "@/components/messages/thread-view";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { fetchDmPlatformStatus, type DmPlatformStatus } from "@/lib/direct-messages";
import { headT } from "@/lib/i18n/head";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/messages/$threadId")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "messages");
    return { meta: [{ title: t("meta.title") }, { name: "robots", content: "noindex, nofollow" }] };
  },
  component: ThreadPage,
});

function ThreadPage() {
  const { t } = useTranslation("messages");
  const { threadId } = Route.useParams();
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
        ) : UUID.test(threadId) ? (
          <ThreadView key={threadId} threadId={threadId} retentionDays={platform.retentionDays} />
        ) : (
          <p className="card-surface p-5 text-sm text-muted-foreground">{t("thread.notFound")}</p>
        )}
      </div>
      <RgNotice className="mt-8" />
    </AppShell>
  );
}
