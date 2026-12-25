import { PageArt } from "@/components/motion/page-art";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { TipsterAnalytics } from "@/components/tipster-analytics";
import { fetchProBadge } from "@/lib/tipster-analytics";

import { ProfileCards } from "@/components/fantasy-arena/cards/card-shelf";
import { ProfileHero } from "@/components/profile/profile-hero";
import { ProfileNav } from "@/components/profile/profile-nav";
import { ProfileStats } from "@/components/profile/profile-stats";
import { PickCard } from "@/components/pick-card";
import { ReferralCard } from "@/components/referral-card";
import { TipsterSupportCard } from "@/components/tipster-support/support-card";
import { TipsterUnlockProgress } from "@/components/tipster-support/unlock-progress";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { fetchFeed, type FeedPick } from "@/lib/pick-data";
import { fetchFollowCounts } from "@/lib/member-follows";
import { fetchPublicProfile, fetchTipsterStats } from "@/lib/records";

export const Route = createFileRoute("/u/$username")({
  head: ({ params }) => ({
    links: [{ rel: "canonical", href: `https://puntr.co.za/u/${params.username}` }],
    meta: [{ title: `${params.username} | Puntr` }],
  }),
  component: PublicProfile,
});

const PAGE = 20;

function PublicProfile() {
  const { t } = useTranslation("account");
  const { username } = Route.useParams();
  const { profile: me } = useSession();
  const {
    data: profile,
    failed,
    loading,
  } = useAsync(() => fetchPublicProfile(username), [username]);
  const userId = profile?.id;
  const { data: stats } = useAsync(
    () => (userId ? fetchTipsterStats(userId) : Promise.resolve(undefined)),
    [userId],
  );
  const { data: followCounts } = useAsync(
    () => (userId ? fetchFollowCounts(userId) : Promise.resolve(undefined)),
    [userId],
  );
  const { data: isPro } = useAsync(
    () => (userId ? fetchProBadge(userId) : Promise.resolve(false)),
    [userId],
  );

  const [picks, setPicks] = useState<FeedPick[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (before?: string) => {
      if (!userId) return;
      setBusy(true);
      try {
        const page = await fetchFeed({ sort: "mine", userId, before, limit: PAGE });
        setPicks((prev) => (before && prev ? [...prev, ...page] : page));
        setMore(page.length === PAGE);
      } finally {
        setBusy(false);
      }
    },
    [userId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  if (failed) return <Shell>{null}</Shell>;
  if (loading) return <Shell>{null}</Shell>;
  if (!profile)
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">{t("record.notFound")}</p>
        <Link to="/" className="mt-3 inline-block text-sm underline">
          ←
        </Link>
      </Shell>
    );

  return (
    <Shell>
      <ProfileHero
        profileId={profile.id}
        username={profile.username}
        avatarUrl={profile.avatar_url}
        foundingNumber={profile.founding_number}
        createdAt={profile.created_at ?? null}
        isPro={!!isPro}
        isAi={!!profile.is_ai_participant}
        stats={stats ?? null}
        followers={followCounts?.followers ?? 0}
        following={followCounts?.following ?? 0}
      />
      <ProfileNav />
      <div id="profile-overview" className="scroll-mt-32" />
      {stats && (
        <div className="mt-6">
          <ProfileStats stats={stats} />
        </div>
      )}
      <ProfileCards username={profile.username} isSelf={!!me && me.id === profile.id} />
      {userId && <TipsterAnalytics tipsterId={userId} />}
      <TipsterSupportCard username={profile.username} isSelf={!!me && me.id === profile.id} />
      {me && me.id === profile.id && <TipsterUnlockProgress compact className="mt-6" />}
      {me && me.id === profile.id && <ReferralCard />}
      <p className="mt-4 rounded-xl border border-border bg-primary-soft/50 p-3 text-sm font-semibold">
        {t("record.note")}
      </p>
      <h2 id="profile-picks" className="mb-3 mt-8 scroll-mt-32 text-lg">
        {t("record.history")}
      </h2>
      {picks && picks.length === 0 && (
        <p className="card-surface rounded-xl p-5 text-sm text-muted-foreground">
          {t("record.empty")}
        </p>
      )}
      <div className="space-y-4">
        {(picks ?? []).map((pick) => (
          <PickCard
            key={pick.id}
            pick={pick}
            fixture={pick.fixture}
            teams={{ home: pick.fixture?.home ?? "", away: pick.fixture?.away ?? "" }}
            kickoff={pick.fixture?.kickoff_at ?? pick.created_at}
          />
        ))}
        {more && picks && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void load(picks[picks.length - 1]?.created_at)}
          >
            {t("record.loadMore")}
          </Button>
        )}
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <PageArt
        kind="scoreboard"
        className="absolute right-4 top-6 hidden h-20 w-32 opacity-80 sm:right-6 sm:block"
      />
      <div className="puntr-rise relative">{children}</div>
    </div>
  );
}
