import { TipsterUnlockProgress } from "@/components/tipster-support/unlock-progress";
import { PslHubBanner } from "@/components/competitions/psl-hub-banner";
import { MatchdayPrompt } from "@/components/growth/matchday-prompt";
import { QuickPicks } from "@/components/picks/quick-picks";
import { FestiveJoinCard } from "@/components/growth/festive-join-card";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import { Fragment, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { AppShell } from "@/components/layout/app-shell";
import { PointsValue } from "@/components/rewards/points-value";
import { WelcomeCelebration } from "@/components/onboarding/welcome-celebration";
import { DiscoverFirstTimeWelcome } from "@/components/discover/discover-first-time-welcome";
import { DiscoverHero } from "@/components/discover/discover-hero";
import { DiscoverContinue } from "@/components/discover/discover-continue";
import { DiscoverMatchdayAlerts } from "@/components/discover/discover-matchday-alerts";
import { DiscoverActivityCenter } from "@/components/discover/discover-activity-center";
import { DiscoverFollowing } from "@/components/discover/discover-following";
import { ForYou } from "@/components/discover/for-you";
import { LeagueRail } from "@/components/discover/league-rail";
import { QuickActions } from "@/components/discover/quick-actions";
import { Blurred, FoundingGateCard, FREE_ITEMS, useGated } from "@/components/intel/guest-gate";
import { IntelPanel } from "@/components/intel/intel-panel";
import { EmptyState } from "@/components/empty-state";
import {
  DuelsTeaser,
  LatestResults,
  LeadersTeaser,
  NewsroomTeaser,
  TableSnapshot,
} from "@/components/predictions/hub";
import {
  FantasyArenaPromo,
  SlipConverterPromo,
} from "@/components/predictions/slip-converter-promo";
import { FilterChips, type FilterChip } from "@/components/match/filter-chips";
import { pinPslFirst } from "@/lib/psl/flags";
import { AdSlot } from "@/components/ads/ad-units";
import { LiveMatchCard } from "@/components/match/live-match-card";
import { NpiPromoCard } from "@/components/npi/npi-promo-card";
import { useMemberWelcome } from "@/hooks/use-member-welcome";
import { useNow } from "@/hooks/use-now";
import { useSession } from "@/components/session";
import { needsOnboardingFavourites } from "@/lib/onboarding";
import { useTeamForms } from "@/hooks/use-team-forms";
import { fetchUpcomingFixtures, groupFixturesByDay } from "@/lib/fixtures";
import { saDayKey } from "@/lib/format";
import { trackEvent } from "@/lib/analytics";
import { headT } from "@/lib/i18n/head";
import type { Sport } from "@/lib/sports/types";

type Search = { sport?: Sport; competition?: string; when?: "today"; source?: "pwa" };

export const Route = createFileRoute("/discover")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const out: Search = {};
    if (search["sport"] === "soccer" || search["sport"] === "rugby") out.sport = search["sport"];
    if (typeof search["competition"] === "string" && search["competition"])
      out.competition = search["competition"].slice(0, 80);
    if (search["when"] === "today") out.when = "today";
    if (search["source"] === "pwa") out.source = "pwa";
    return out;
  },
  head: ({ match }) => {
    const t = headT(match.context.locale, "predictions");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/discover" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.ogTitle") },
        { property: "og:description", content: t("meta.ogDescription") },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: t("title"),
            description: t("meta.description"),
            url: "https://puntr.co.za/discover",
            isPartOf: { "@type": "WebSite", name: "Puntr", url: "https://puntr.co.za/" },
          }),
        },
      ],
    };
  },
  component: Predictions,
});

const HUB_FIXTURES = 6;
/** Fixtures loaded for the hub's league chips, league rail and For You. */
const HUB_FIXTURE_ROWS = 300;
/** Fixtures whose teams get form dots (the first ones shown); keeps the form query the size it was. */
const HUB_FORM_FIXTURES = 60;

function Predictions() {
  const { t } = useTranslation("predictions");
  const { t: tc } = useTranslation("common");
  const { t: tm } = useTranslation("matchcard");
  const navigate = useNavigate({ from: "/discover" });
  const [fixtures, setFixtures] = useState<Awaited<ReturnType<typeof fetchUpcomingFixtures>>>([]);
  const [fixturesLoading, setFixturesLoading] = useState(true);
  const welcome = useMemberWelcome();
  // A new member who arrives here before saving favourites (for example by closing the app) goes back to that step.
  const { user, profile } = useSession();
  useEffect(() => {
    trackEvent("discover_viewed", { authenticated: Boolean(user) });
  }, [user?.id]);
  useEffect(() => {
    if (!user || !profile) return;
    void needsOnboardingFavourites(user.id, user.created_at).then((needed) => {
      if (needed) void navigate({ to: "/join" as never, replace: true });
    });
  }, [user, profile, navigate]);
  const { sport, competition, when } = Route.useSearch();
  const now = useNow(60_000);
  useEffect(() => {
    let active = true;
    setFixturesLoading(true);
    // Enough rows for every covered league in the next 10 days (a 60-row cap only reached about two days ahead, so
    // leagues playing later in the window, including newly added ones, were missing from the chips and the rail).
    fetchUpcomingFixtures({ sport, days: 10, limit: HUB_FIXTURE_ROWS })
      .then((rows) => {
        if (active) setFixtures(rows);
      })
      .catch((error: unknown) => {
        console.error("Discover fixtures load failed", error);
        if (active) setFixtures([]);
      })
      .finally(() => {
        if (active) setFixturesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sport]);
  const todayKey = now ? saDayKey(now) : null;
  // League chips come from what is actually loaded, so a league appears only when it has fixtures.
  const leagues = Array.from(
    fixtures.reduce(
      (m, f) => m.set(f.competition, (m.get(f.competition) ?? 0) + 1),
      new Map<string, number>(),
    ),
  ).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const todayCount = todayKey
    ? fixtures.filter((f) => saDayKey(f.kickoff_at) === todayKey).length
    : 0;
  const shown = pinPslFirst(fixtures).filter(
    (f) =>
      (!competition || f.competition === competition) &&
      (when !== "today" || (todayKey !== null && saDayKey(f.kickoff_at) === todayKey)),
  );
  // The hub previews the next few matches; the full list lives on /fixtures.
  const days = groupFixturesByDay(shown.slice(0, HUB_FIXTURES));
  const gated = useGated();
  // Position of each fixture across all days, so the first FREE_ITEMS stay open for guests.
  const order = new Map(days.flatMap((d) => d.fixtures).map((f, i) => [f.id, i]));
  const { forms, rows } = useTeamForms(
    [...fixtures.slice(0, HUB_FORM_FIXTURES), ...shown.slice(0, HUB_FIXTURES)].flatMap((f) => [
      f.home,
      f.away,
    ]),
  );
  const active = when === "today" ? "@today" : (competition ?? "@all");
  const chips: FilterChip[] = [
    { key: "@all", label: tm("filter.all"), count: fixtures.length },
    ...(todayCount > 0 ? [{ key: "@today", label: tm("filter.today"), count: todayCount }] : []),
    ...leagues.map(([name, n]) => ({ key: name, label: name, count: n })),
  ];
  const select = (key: string) =>
    void navigate({
      search: {
        ...(sport ? { sport } : {}),
        ...(key === "@today" ? { when: "today" as const } : {}),
        ...(key.startsWith("@") ? {} : { competition: key }),
      },
      replace: true,
      resetScroll: false,
    });

  return (
    <AppShell>
      <WelcomeCelebration />
      {/* PWA start page: greeting, one clear next step and a live snapshot, then every destination one tap away. */}
      <DiscoverHero fixtures={fixtures} now={now} welcome={welcome} />
      <QuickPicks fixtures={fixtures} now={now} className="mb-10" />
      <QuickActions liveCount={fixtures.filter((f) => f.status === "live").length} />
      <DiscoverContinue />
      <DiscoverMatchdayAlerts />
      <DiscoverFollowing />
      <MatchdayPrompt placement="discover" className="mb-8" />
      <FestiveJoinCard placement="discover" className="mb-8" />
      <PslHubBanner placement="discover" className="mb-8" />
      <TipsterUnlockProgress compact className="mb-8" />
      <PointsValue className="mb-8" />
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-xl sm:text-2xl">{t("hub.next.title")}</h2>
        <Link
          to="/fixtures"
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          {t("hub.next.cta", { count: fixtures.length })}
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>

      {chips.length > 2 && (
        <FilterChips
          id="discover-filter"
          className="mb-6"
          chips={chips}
          active={active}
          onSelect={select}
          label={t("filter.label")}
        />
      )}

      {fixturesLoading && (
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-border bg-card/60"
            />
          ))}
        </div>
      )}
      {!fixturesLoading && days.length === 0 && (
        <EmptyState art="pitch" title={t("empty.title")} body={t("empty.body")} />
      )}

      {!fixturesLoading && (
        <MotionConfig reducedMotion="user">
          <LayoutGroup id="predictions-grid">
            <div className="space-y-8">
              {days.map((day, dayIndex) => (
                <motion.section key={day.label} layout aria-label={day.label}>
                  <h2 className="mb-3 flex items-center gap-3 text-sm font-semibold text-muted-foreground">
                    <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
                    {day.label}
                    <span className="h-px flex-1 bg-border" aria-hidden="true" />
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] tnum">
                      {day.fixtures.length}
                    </span>
                  </h2>
                  <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {day.fixtures.map((f) => {
                        const i = order.get(f.id) ?? 0;
                        const locked = gated(i);
                        return (
                          <Fragment key={f.id}>
                            {i === FREE_ITEMS && locked && (
                              <li className="col-span-full">
                                <FoundingGateCard />
                              </li>
                            )}
                            <motion.li
                              layout
                              initial={{ opacity: 0, y: 12, scale: 0.98 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.96 }}
                              transition={{ type: "spring", stiffness: 380, damping: 32 }}
                              className="min-w-0"
                            >
                              <LiveMatchCard
                                fixture={f}
                                forms={forms}
                                rows={rows}
                                sportLabel={tc(`sport.${f.sport}`)}
                                locked={locked}
                              >
                                {locked && (
                                  <Blurred gated>
                                    <IntelPanel compact />
                                  </Blurred>
                                )}
                              </LiveMatchCard>
                            </motion.li>
                          </Fragment>
                        );
                      })}
                    </AnimatePresence>
                  </ul>
                  {dayIndex === 0 && (
                    <AdSlot placement="matchday-list" format="banner" className="mt-4" />
                  )}
                </motion.section>
              ))}
            </div>
          </LayoutGroup>
        </MotionConfig>
      )}

      {!fixturesLoading && shown.length > HUB_FIXTURES && (
        <div className="mt-6 flex justify-center">
          <Link
            to="/fixtures"
            className="inline-flex h-11 items-center gap-2 rounded-md border border-border px-5 text-sm font-semibold hover:bg-muted"
          >
            {t("hub.next.more", { count: shown.length - HUB_FIXTURES })}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      )}

      <DiscoverFirstTimeWelcome
        welcome={welcome}
        now={now}
        fixtures={fixtures}
        forms={forms}
        rows={rows}
      />
      {/* NO PUNT INTENDED.: members only; renders nothing until an issue is live (owner, 19 Dec 2026). */}
      <NpiPromoCard placement="discover" className="mt-10" />
      <ForYou fixtures={fixtures} />
      <DiscoverActivityCenter />

      <>
        <div className="mt-12">
          <LeagueRail fixtures={fixtures} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <SlipConverterPromo />
          <FantasyArenaPromo />
        </div>
      </>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <DuelsTeaser />
        <LatestResults />
        <TableSnapshot />
        <LeadersTeaser />
        <NewsroomTeaser />
      </div>

      <p className="mt-6 text-xs text-muted-foreground">{t("note")}</p>
    </AppShell>
  );
}
