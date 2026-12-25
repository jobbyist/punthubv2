import { FavouritesEditor } from "@/components/favourites/favourites-editor";
import { DiscoverCta } from "@/components/growth/discover-cta";
import { FollowedTeams } from "@/components/teams/followed-teams";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useEffect, useState, type ReactNode } from "react";
import { fetchDmEnabled } from "@/lib/direct-messages";

import { AccountPage, RequireMember } from "@/components/account-gate";
import { UsernameEditor } from "@/components/username-editor";
import { AnnualPassClaim } from "@/components/annual-pass-claim";
import { BillingHistory } from "@/components/billing-history";
import { PreferredBookmakerSelect } from "@/components/bookmakers/preferred-bookmaker";
import { AvatarUploader } from "@/components/avatar-uploader";
import { IdentityCard } from "@/components/identity-card";
import { PushNotificationSettings } from "@/components/push-notification-settings";
import { PlanLimits } from "@/components/plan-limits";
import { NotificationPreferences } from "@/components/notification-preferences";
import { MemberDetailsForm } from "@/components/member-details-form";
import { ProfileCompletion } from "@/components/profile-completion";
import { QuestsChecklist } from "@/components/quests-checklist";
import { ReferralCard } from "@/components/referral-card";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useSession } from "@/components/session";
import { TipsterUnlockProgress } from "@/components/tipster-support/unlock-progress";
import { headT } from "@/lib/i18n/head";

export const Route = createFileRoute("/account/")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "account");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/account" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { name: "robots", content: "noindex, nofollow" },
      ],
    };
  },
  component: Account,
});

function Account() {
  const { t } = useTranslation("account");
  const { user } = useSession();
  return (
    <RequireMember>
      {(profile) => (
        <AccountPage>
          <h1 className="text-3xl">{t("home.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("home.subtitle", { email: user?.email ?? "" })}
          </p>

          <ProfileCompletion />

          <div id="get-started">
            <QuestsChecklist />
          </div>

          <AvatarUploader />

          {profile.founding_number ? (
            <div className="mt-6">
              <AnnualPassClaim compact />
            </div>
          ) : null}

          {user ? <MemberDetailsForm userId={user.id} /> : null}

          {user ? <FollowedTeams /> : null}

          {user ? <FavouritesEditor userId={user.id} /> : null}

          {user ? <PreferredBookmakerSelect userId={user.id} /> : null}

          <BillingHistory className="mt-6" />

          <DiscoverCta placement="account" className="mt-6" />

          <PlanLimits usage className="mt-6" />

          <TipsterUnlockProgress compact className="mt-6" />

          <NotificationSettingsAnchor>
            <h2 className="mb-2 text-xl font-semibold">Notification settings</h2>
            <PushNotificationSettings />
            {user ? <NotificationPreferences userId={user.id} /> : null}
          </NotificationSettingsAnchor>
          <IdentityCard />

          <dl className="card-surface mt-6 divide-y divide-border">
            <UsernameEditor initialUsername={profile.username} />
            <div className="flex items-center justify-between gap-4 p-4 text-sm">
              <dt className="text-muted-foreground">
                {profile.founding_number
                  ? t("home.founding", { number: profile.founding_number })
                  : t("home.member")}
              </dt>
              <dd>
                <Link
                  to="/u/$username"
                  params={{ username: profile.username }}
                  className="text-primary underline"
                >
                  {t("home.recordLink")}
                </Link>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 p-4 text-sm">
              <dt className="text-muted-foreground">{t("home.language")}</dt>
              <dd>
                <LanguageSwitcher hideLabel />
              </dd>
            </div>
          </dl>

          <ReferralCard />

          <Link to="/rewards" className="card-surface mt-4 block p-4 hover:bg-muted/40">
            <p className="font-semibold">{t("home.rewardsLink")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("home.rewardsBody")}</p>
          </Link>

          <Link
            to="/account/responsible-play"
            className="card-surface mt-4 block p-4 hover:bg-muted/40"
          >
            <p className="font-semibold">Responsible Play controls</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Self-exclusion, Take A Break and confidential counselling referrals.
            </p>
          </Link>

          <Link to="/account/security" className="card-surface mt-4 block p-4 hover:bg-muted/40">
            <p className="font-semibold">{t("home.securityLink")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("home.securityBody")}</p>
          </Link>

          <MessagesLink />

          <Link to="/account/privacy" className="card-surface mt-4 block p-4 hover:bg-muted/40">
            <p className="font-semibold">{t("home.privacyLink")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("home.privacyBody")}</p>
          </Link>

          <Link
            to="/account/feedback"
            className="card-surface mt-4 block p-4 transition hover:border-primary/40 hover:bg-muted/40"
          >
            <p className="font-semibold">My feedback & support requests</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Track your bug reports, complaints and suggestions, and read updates from the Puntr
              team.
            </p>
          </Link>
        </AccountPage>
      )}
    </RequireMember>
  );
}


/**
 * The account route is member-gated and hydrates asynchronously. Native fragment scrolling can
 * happen before this section exists, so repeat the scroll once the gated section has mounted.
 */
function NotificationSettingsAnchor({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (window.location.hash !== "#notification-settings") return;

    const firstFrame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const target = document.getElementById("notification-settings");
        if (!target) return;
        target.scrollIntoView({ behavior: "auto", block: "start" });
        target.focus({ preventScroll: true });
      });
    });

    return () => window.cancelAnimationFrame(firstFrame);
  }, []);

  return (
    <div id="notification-settings" tabIndex={-1} className="scroll-mt-24 focus:outline-none">
      {children}
    </div>
  );
}

/** Shown only once direct messages are switched on for the platform. */
function MessagesLink() {
  const { t } = useTranslation("account");
  const [on, setOn] = useState(false);
  useEffect(() => {
    void fetchDmEnabled().then(setOn);
  }, []);
  if (!on) return null;
  return (
    <Link to="/messages" className="card-surface mt-4 block p-4 hover:bg-muted/40">
      <p className="font-semibold">{t("home.messagesLink")}</p>
      <p className="mt-1 text-sm text-muted-foreground">{t("home.messagesBody")}</p>
    </Link>
  );
}
