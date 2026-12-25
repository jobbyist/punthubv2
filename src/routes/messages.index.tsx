import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  FeatureHero,
  featureHeroPrimary,
  featureHeroSecondary,
} from "@/components/feature/feature-hero";
import { MessagesLogo } from "@/components/feature/feature-logo";
import { AppShell } from "@/components/layout/app-shell";
import { ConversationList } from "@/components/messages/conversation-list";
import { DmSwitches } from "@/components/messages/dm-switches";
import { HeroChat } from "@/components/messages/hero-chat";
import { useSession } from "@/components/session";
import {
  fetchDmPlatformStatus,
  fetchDmSettings,
  type DmPlatformStatus,
} from "@/lib/direct-messages";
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
  /** Null until known. False = both switches are off, so the page starts with them. */
  const [optedIn, setOptedIn] = useState<boolean | null>(null);
  /** Stays on screen for the whole first visit, so switching one on does not take the other away. */
  const [showSwitches, setShowSwitches] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    void fetchDmPlatformStatus().then(setPlatform);
  }, []);
  useEffect(() => {
    if (!userId) return;
    fetchDmSettings(userId)
      .then((s) => {
        const on = s.allow_league || s.allow_pro_tipster;
        setOptedIn(on);
        setShowSwitches(!on);
      })
      .catch(() => setOptedIn(true));
  }, [userId]);

  const on = Boolean(platform?.enabled);
  return (
    <AppShell showAffiliateBanner={false}>
      <FeatureHero
        logo={<MessagesLogo onInk className="text-xl sm:text-2xl" />}
        title={t("hero.title")}
        lead={t("hero.lead")}
        aside={on && user && optedIn !== false ? undefined : <HeroChat />}
        actions={
          loading || !on ? undefined : user ? (
            <Link to="/account/privacy" hash="messages" className={featureHeroSecondary}>
              {t("settingsLink")}
            </Link>
          ) : (
            <Link to="/join" className={featureHeroPrimary}>
              {t("signInCta")}
            </Link>
          )
        }
      />
      {loading || platform === null || (user && optedIn === null) ? (
        <div className="puntr-shimmer h-40 rounded-[1.375rem]" aria-busy="true" />
      ) : !on ? (
        <section className="rounded-[1.375rem] bg-card p-5">
          <h2 className="text-xl">{t("off.title")}</h2>
          <p className="mt-1 text-base text-muted-foreground">{t("off.body")}</p>
        </section>
      ) : !user ? (
        <p className="rounded-[1.375rem] bg-card p-5 text-base text-muted-foreground">
          {t("signIn")}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {showSwitches && (
            <section className="puntr-rise rounded-[1.375rem] bg-card p-5">
              <h2 className="text-xl">{t("optIn.title")}</h2>
              <p className="mt-1 text-base text-muted-foreground">{t("optIn.body")}</p>
              <div className="mt-2">
                <DmSwitches
                  userId={user.id}
                  onSaved={(s) => setOptedIn(s.allow_league || s.allow_pro_tipster)}
                />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t("settings.privacy", { days: platform.retentionDays })}
              </p>
            </section>
          )}
          <ConversationList />
        </div>
      )}
    </AppShell>
  );
}
