import { FavouritesEditor } from "@/components/favourites/favourites-editor";
import { FollowedTeams } from "@/components/teams/followed-teams";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, Share2 } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PitchLines } from "@/components/feature/feature-hero";
import { UserAvatar } from "@/components/user-avatar";

import { RequireMember } from "@/components/account-gate";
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
import { useAsync } from "@/hooks/use-async";
import {
  ACCOUNT_LINKS,
  ACCOUNT_SECTIONS,
  isAccountSection,
  lastCalls,
  sectionForHash,
  type AccountSection,
  type CallMark,
} from "@/lib/account-sections";
import { analytics } from "@/lib/analytics";
import { fetchDmEnabled, fetchUnreadCount } from "@/lib/direct-messages";
import { formatDate, points } from "@/lib/format";
import { headT } from "@/lib/i18n/head";
import { getMemberSignals } from "@/lib/member-signals.functions";
import { historyLabelKey } from "@/lib/points-history";
import { fetchTipsterStats } from "@/lib/records";
import { fetchBalance, fetchHistory } from "@/lib/rewards-data";
import { fetchWallet } from "@/lib/wallet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/account/")({
  validateSearch: (s: Record<string, unknown>): { section?: AccountSection } =>
    isAccountSection(s["section"]) ? { section: s["section"] } : {},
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

type Profile = NonNullable<ReturnType<typeof useSession>["profile"]>;

function Account() {
  const { section } = Route.useSearch();
  const navigate = useNavigate();

  // `/account#identity` and the other older links open their section, then scroll to the part they name.
  useEffect(() => {
    const target = sectionForHash(window.location.hash);
    if (target && target !== section)
      void navigate({ to: "/account", search: { section: target }, hash: true, replace: true });
  }, [section, navigate]);

  return (
    <RequireMember>
      {(profile) => (
        <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10 lg:max-w-5xl">
          {section ? (
            <SectionView section={section} profile={profile} />
          ) : (
            <Home profile={profile} />
          )}
        </div>
      )}
    </RequireMember>
  );
}

function Home({ profile }: { profile: Profile }) {
  const { t, i18n } = useTranslation("account");
  const { user } = useSession();
  const plan = useAsync(
    () =>
      Promise.all([fetchWallet(), getMemberSignals()])
        .then(([wallet, signals]) =>
          wallet && signals ? { credits: wallet.credits, pro: signals.pro } : null,
        )
        .catch(() => null),
    [profile.id],
  );
  // Unread conversations, or null while Messages is switched off for the platform (the row stays hidden).
  const unread = useAsync(
    async () => ((await fetchDmEnabled()) ? await fetchUnreadCount() : null),
    [profile.id],
  );
  const since = new Date(user?.created_at ?? Date.now()).toLocaleDateString(i18n.language, {
    month: "long",
    year: "numeric",
    timeZone: "Africa/Johannesburg",
  });

  const share = async () => {
    const url = `https://puntr.co.za/u/${profile.username}`;
    analytics.shareClicked("profile");
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ text: t("me.shareText", { url }) });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success(t("me.shareCopied"));
    } catch {
      /* The member closed the share sheet. */
    }
  };

  const row = (key: string, title: string, body: string, link: { to: string; search?: object }) => (
    <li key={key}>
      <Link
        {...(link as { to: "/account" })}
        className="flex min-h-18 items-center gap-4 py-3 transition-colors hover:text-primary"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold">{title}</span>
          <span className="block text-sm text-muted-foreground">{body}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );

  return (
    <div className="space-y-4">
      <header className="stage relative isolate overflow-hidden rounded-[1.75rem] p-5 sm:p-8">
        <PitchLines />
        <div className="flex items-center gap-4">
          <Link
            to="/account"
            search={{ section: "profile" }}
            aria-label={t("me.sections.profile.title")}
            className="rounded-full ring-2 ring-volt"
          >
            <UserAvatar
              username={profile.username}
              url={profile.avatar_url}
              className="size-16 text-2xl sm:size-20"
            />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl sm:text-4xl">
              {profile.display_name || profile.username}
            </h1>
            <p className="mt-1 text-sm text-pitch-muted">{t("me.since", { when: since })}</p>
          </div>
          <button
            type="button"
            onClick={() => void share()}
            className="inline-flex size-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white text-sm font-bold text-[#0c100d] hover:bg-mint sm:w-auto sm:px-5"
          >
            <Share2 className="size-4" aria-hidden />
            <span className="sr-only sm:not-sr-only">{t("me.share")}</span>
          </button>
        </div>
        <LastCalls profile={profile} />
      </header>

      <ProfileCompletion />

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <PointsCard profile={profile} />
          <div id="get-started" className="scroll-mt-24">
            <QuestsChecklist />
          </div>
          <ReferralCard />
        </div>
        <section className="rounded-2xl bg-card px-5 pb-2 pt-5" aria-labelledby="settings-title">
          <h2 id="settings-title" className="text-xl">
            {t("me.settings")}
          </h2>
          <ul className="mt-1 divide-y divide-border">
            {typeof unread.data === "number" &&
              row(
                "messages",
                t("me.links.messages.title"),
                unread.data > 0
                  ? t("me.links.messages.unread", { count: unread.data })
                  : t("me.links.messages.body"),
                { to: "/messages" },
              )}
            {ACCOUNT_SECTIONS.map((k) =>
              row(
                k,
                t(`me.sections.${k}.title`),
                k === "plan"
                  ? plan.data
                    ? t("me.sections.plan.body", {
                        plan: t(plan.data.pro ? "me.pro" : "me.free"),
                        count: plan.data.credits,
                      })
                    : t("me.sections.plan.bodyShort")
                  : t(`me.sections.${k}.body`),
                { to: "/account", search: { section: k } },
              ),
            )}
            {ACCOUNT_LINKS.map((l) =>
              row(l.key, t(`me.links.${l.key}.title`), t(`me.links.${l.key}.body`), { to: l.to }),
            )}
            <li className="flex min-h-18 items-center justify-between gap-4 py-3">
              <span className="text-base font-bold">{t("me.language")}</span>
              <LanguageSwitcher hideLabel />
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}

const MARK_LOOK: Record<CallMark, { bar: string; label: "right" | "wrong" | "void" }> = {
  W: { bar: "h-12 bg-volt", label: "right" },
  L: { bar: "h-5 bg-white/35", label: "wrong" },
  V: { bar: "h-2 bg-white/20", label: "void" },
};

/** The last ten decided picks as bars, oldest on the left. Tall and green came off; the rest is shown just as plainly. */
function LastCalls({ profile }: { profile: Profile }) {
  const { t } = useTranslation("account");
  const stats = useAsync(() => fetchTipsterStats(profile.id), [profile.id]);
  const calls = lastCalls(stats.data?.form_last_10 ?? "");
  return (
    <div className="mt-6">
      <p className="font-display text-xl font-extrabold leading-tight sm:text-2xl">
        {stats.data === null
          ? "\u00a0"
          : calls.decided
            ? t("me.callsTitle", { right: calls.right, decided: calls.decided })
            : t("me.callsNone")}
      </p>
      {calls.marks.length > 0 ? (
        <>
          <ol className="mt-4 flex h-12 items-end gap-1.5" aria-label={t("me.callsTitle", calls)}>
            {calls.marks.map((m, i) => (
              <li
                key={i}
                className={cn("puntr-grow-y flex-1 origin-bottom rounded-lg", MARK_LOOK[m].bar)}
                style={{ animationDelay: `${i * 45}ms` }}
              >
                <span className="sr-only">{t(`me.${MARK_LOOK[m].label}`)}</span>
              </li>
            ))}
          </ol>
          <div className="mt-2 flex justify-between text-[13px] text-pitch-muted" aria-hidden>
            <span>{t("me.oldest")}</span>
            <span>{t("me.newest")}</span>
          </div>
        </>
      ) : (
        <p className="mt-1 text-sm text-pitch-muted">{t("me.callsEmpty")}</p>
      )}
      <Link
        to="/u/$username"
        params={{ username: profile.username }}
        className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-volt hover:underline"
      >
        {t("me.record")} <ChevronRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}

function PointsCard({ profile }: { profile: Profile }) {
  const { t } = useTranslation(["account", "rewards"]);
  const balance = useAsync(() => fetchBalance().catch(() => null), [profile.id]);
  const history = useAsync(() => fetchHistory(profile.id, 5), [profile.id]);
  const rows = history.data?.rows ?? [];
  return (
    <section className="rounded-2xl bg-card p-5" aria-labelledby="points-title">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="points-title" className="text-xl">
          {t("me.points")}
        </h2>
        <span className="font-display text-3xl font-extrabold text-primary tnum">
          {typeof balance.data === "number" ? points(balance.data) : ""}
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {history.data ? t("rewards:history.empty") : "\u00a0"}
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-border">
          {rows.map((h) => (
            <li key={h.id} className="flex min-h-16 items-center justify-between gap-4 py-2">
              <span className="min-w-0">
                <span className="block text-base font-semibold leading-snug">
                  {t(`rewards:${historyLabelKey(h)}`)}
                </span>
                <span className="block text-[13px] text-muted-foreground">
                  {h.rule_code === "quest" && h.reason ? `${h.reason}, ` : ""}
                  <span className="tnum">{formatDate(h.created_at)}</span>
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 font-display text-lg font-extrabold tnum",
                  h.points > 0 ? "text-primary" : "text-muted-foreground",
                )}
              >
                {h.points > 0 ? "+" : ""}
                {points(h.points)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link
        to="/rewards"
        {...(rows.length ? { hash: "points-history" } : {})}
        className="mt-2 flex h-12 items-center justify-center rounded-xl bg-primary-soft text-sm font-bold text-accent-foreground hover:bg-primary hover:text-primary-foreground"
      >
        {rows.length ? t("me.pointsAll", { count: history.data?.total ?? 0 }) : t("me.pointsLink")}
      </Link>
    </section>
  );
}

function SectionView({ section, profile }: { section: AccountSection; profile: Profile }) {
  const { t } = useTranslation("account");
  const { user } = useSession();
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) {
      window.scrollTo(0, 0);
      return;
    }
    const frame = window.requestAnimationFrame(() =>
      window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView()),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [section]);
  return (
    <div className="mx-auto max-w-2xl">
      <Link
        to="/account"
        search={{}}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> {t("me.back")}
      </Link>
      <h1 className="mt-2 text-3xl sm:text-4xl">{t(`me.sections.${section}.title`)}</h1>
      {section === "profile" && (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("home.subtitle", { email: user?.email ?? "" })}
          </p>
          <AvatarUploader />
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
          </dl>
          <MemberDetailsForm userId={profile.id} />
        </>
      )}
      {section === "teams" && (
        <>
          <FollowedTeams />
          <FavouritesEditor userId={profile.id} />
          <PreferredBookmakerSelect userId={profile.id} />
        </>
      )}
      {section === "alerts" && (
        <div id="notification-settings" className="scroll-mt-24">
          <PushNotificationSettings />
          <NotificationPreferences userId={profile.id} />
        </div>
      )}
      {section === "plan" && (
        <>
          {profile.founding_number ? (
            <div className="mt-6">
              <AnnualPassClaim compact />
            </div>
          ) : null}
          <PlanLimits usage className="mt-6" />
          <BillingHistory className="mt-6" />
          <TipsterUnlockProgress compact className="mt-6" />
        </>
      )}
      {section === "identity" && <IdentityCard />}
    </div>
  );
}
