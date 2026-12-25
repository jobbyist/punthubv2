import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { AppShell } from "@/components/layout/app-shell";
import { ConversationList } from "@/components/messages/conversation-list";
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

/** One conversation: the chat fills the screen on phones; from large screens the list sits beside it. */
function ThreadPage() {
  const { t } = useTranslation("messages");
  const { threadId } = Route.useParams();
  const { user, loading } = useSession();
  const [platform, setPlatform] = useState<DmPlatformStatus | null>(null);

  useEffect(() => {
    void fetchDmPlatformStatus().then(setPlatform);
  }, []);

  const note = (copy: string) => (
    <div className="rounded-[1.375rem] bg-card p-5">
      <p className="text-base text-muted-foreground">{copy}</p>
      <Link
        to="/messages"
        className="mt-2 inline-flex min-h-11 items-center font-bold text-primary hover:underline"
      >
        {t("thread.back")}
      </Link>
    </div>
  );

  return (
    <AppShell showAffiliateBanner={false}>
      {loading || platform === null ? (
        <div className="puntr-shimmer h-96 rounded-[1.375rem]" aria-busy="true" />
      ) : !user ? (
        note(t("signIn"))
      ) : !platform.enabled ? (
        note(t("off.body"))
      ) : !UUID.test(threadId) ? (
        note(t("thread.notFound"))
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="hidden lg:block">
            <ConversationList activeId={threadId} />
          </div>
          <ThreadView key={threadId} threadId={threadId} retentionDays={platform.retentionDays} />
        </div>
      )}
      <RgNotice className="mt-8" />
    </AppShell>
  );
}
