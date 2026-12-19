import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, Table2, Users } from "lucide-react";
import { useTranslation } from "react-i18next";

import { FavouriteLeagueButton } from "@/components/competitions/favourite-button";
import { PslPreviewList } from "@/components/competitions/psl-preview";
import { PslSeasonLeagueCard } from "@/components/competitions/psl-season-league";
import {
  PslAwards,
  PslChampions,
  PslGoalStats,
  PslNews,
  PslTopScorers,
} from "@/components/competitions/psl-stats";
import { PslWeeklyBoard } from "@/components/competitions/psl-weekly-board";
import { AppShell } from "@/components/layout/app-shell";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { HeroBackdrop } from "@/components/motion/hero-backdrop";
import { RgNotice } from "@/components/rg-notice";
import {
  competitionBySlug,
  competitionSlug,
  DIRECTORY_URL,
  FEATURED_COMPETITION,
  SITE_URL,
} from "@/lib/competitions/directory";
import { useCompetitionFavourites } from "@/lib/competitions/favourites";
import {
  fetchCompetitionFixtures,
  fetchLeagueNews,
  type LeagueFixture,
  type LeagueNewsItem,
} from "@/lib/competitions/hub-data";
import { PSL_CHAMPIONS } from "@/lib/competitions/psl-history";
import { getPslPreviews, type PslPreview } from "@/lib/competitions/psl-previews.functions";
import { leagueGoalStats } from "@/lib/competitions/psl-stats";
import { formatDate, formatTime } from "@/lib/format";
import { headT } from "@/lib/i18n/head";
import { fetchSoccerCoverage } from "@/lib/sports/coverage-data";
import { fetchStandings, type StandingRow } from "@/lib/standings-data";

export const Route = createFileRoute("/competitions/$slug")({
  loader: async ({ params }) => {
    const league = competitionBySlug(params.slug);
    if (!league) throw notFound();
    const psl = league.key === FEATURED_COMPETITION;
    // Coverage, the PSL table and the PSL headlines run alongside the fixtures and the previews (which need the
    // fixture ids). Everything is in the first HTML so visitors and search engines get it without client fetches.
    const coverageLoad = fetchSoccerCoverage().catch(() => null);
    const standingsLoad = psl
      ? fetchStandings(league.key).catch((): StandingRow[] => [])
      : Promise.resolve([] as StandingRow[]);
    const newsLoad = psl
      ? fetchLeagueNews(league.key, 8).catch((): LeagueNewsItem[] => [])
      : Promise.resolve([] as LeagueNewsItem[]);
    const fixtures = await fetchCompetitionFixtures(league.name).catch((): LeagueFixture[] => []);
    const [coverage, previews, standings, news] = await Promise.all([
      coverageLoad,
      psl && fixtures.length > 0
        ? getPslPreviews({
            data: { fixtureIds: fixtures.slice(0, 12).map((f) => f.id), language: "en" },
          }).catch((): PslPreview[] => [])
        : Promise.resolve([] as PslPreview[]),
      standingsLoad,
      newsLoad,
    ]);
    const tableRows = standings.filter((r) => r.group_name === standings[0]?.group_name);
    const live = coverage?.competitions.find((c) => c.key === league.key);
    return {
      league,
      fixtures,
      previews,
      goalStats: psl ? leagueGoalStats(tableRows) : null,
      tableSource: tableRows[0]?.source_domain ?? null,
      tableUpdatedAt: tableRows[0]?.synced_at ?? null,
      news,
      tableListed: live?.tableListed ?? false,
      teams: live?.teams ?? league.teams,
    };
  },
  head: ({ match, loaderData }) => {
    const t = headT(match.context.locale, "competitions");
    const league = loaderData?.league;
    if (!league) return {};
    const url = `${DIRECTORY_URL}/${competitionSlug(league.name)}`;
    const psl = league.key === FEATURED_COMPETITION;
    const vars = { league: league.name };
    const title = psl ? t("meta.pslTitle") : t("meta.leagueTitle", vars);
    const description = psl ? t("meta.pslDescription") : t("meta.leagueDescription", vars);
    const fixtures = loaderData?.fixtures ?? [];
    return {
      links: [{ rel: "canonical", href: url }],
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "SportsOrganization",
                name: league.name,
                sport: "Football",
                url,
                ...(psl
                  ? {
                      logo: `${SITE_URL}/leagues/psl.webp`,
                      foundingDate: "1996",
                      location: { "@type": "Country", name: "South Africa" },
                      award: `${PSL_CHAMPIONS[PSL_CHAMPIONS.length - 1]!.season} champions: ${PSL_CHAMPIONS[PSL_CHAMPIONS.length - 1]!.club}`,
                    }
                  : {}),
                ...(fixtures.length
                  ? {
                      event: fixtures.slice(0, 20).map((f) => ({
                        "@type": "SportsEvent",
                        name: `${f.home} vs ${f.away}`,
                        startDate: f.kickoff_at,
                        url: `${SITE_URL}/match/${f.id}`,
                        homeTeam: { "@type": "SportsTeam", name: f.home },
                        awayTeam: { "@type": "SportsTeam", name: f.away },
                        superEvent: { "@type": "SportsEvent", name: league.name },
                      })),
                    }
                  : {}),
              },
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Puntr", item: `${SITE_URL}/` },
                  {
                    "@type": "ListItem",
                    position: 2,
                    name: t("breadcrumb"),
                    item: DIRECTORY_URL,
                  },
                  { "@type": "ListItem", position: 3, name: league.name, item: url },
                ],
              },
            ],
          }),
        },
      ],
    };
  },
  component: LeaguePage,
});

function LeaguePage() {
  const { t } = useTranslation("competitions");
  const {
    league,
    fixtures,
    previews,
    goalStats,
    tableSource,
    tableUpdatedAt,
    news,
    tableListed,
    teams,
  } = Route.useLoaderData();
  const favourites = useCompetitionFavourites();
  const psl = league.key === FEATURED_COMPETITION;

  return (
    <AppShell>
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-muted-foreground">
        <Link to="/" className="hover:underline">
          Puntr
        </Link>{" "}
        /{" "}
        <Link to="/competitions" className="hover:underline">
          {t("breadcrumb")}
        </Link>{" "}
        / <span aria-current="page">{league.name}</span>
      </nav>

      <header className="relative isolate -mx-4 overflow-hidden border-b border-border px-4 pb-8 pt-4 sm:-mx-6 sm:px-6">
        <HeroBackdrop variant="grid" />
        {psl ? (
          <div className="flex flex-wrap items-center gap-4 sm:gap-5">
            <CompetitionBadge
              name={league.name}
              showName={false}
              size="lg"
              alt={t("hub.logoAlt")}
            />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-primary">
                {t("hub.eyebrow")}
              </p>
              <h1 className="mt-1 text-[clamp(2rem,5vw,3.2rem)] leading-[1.04]">
                {t("hub.title")}
              </h1>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <CompetitionBadge name={league.name} showName={false} />
              <p className="text-xs font-bold uppercase tracking-wide text-primary">
                {t(`region.${league.region}`)}
              </p>
            </div>
            <h1 className="mt-3 text-[clamp(2rem,5vw,3.2rem)] leading-[1.04]">{league.name}</h1>
          </>
        )}
        <p className="mt-3 max-w-2xl text-muted-foreground">
          {psl ? t("hub.lead") : t("league.lead", { league: league.name })}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <FavouriteLeagueButton
            competition={league}
            favourites={favourites}
            source={psl ? "psl_hub" : "league_page"}
            size="md"
          />
          {tableListed && (
            <Link
              to="/tables"
              search={{ league: league.key }}
              className="inline-flex h-10 items-center gap-1.5 border border-border px-4 text-sm font-semibold hover:border-primary hover:text-primary"
            >
              <Table2 className="size-4" aria-hidden="true" />
              {t("league.table")}
            </Link>
          )}
          <Link
            to="/teams"
            search={{ comp: league.key }}
            className="inline-flex h-10 items-center gap-1.5 border border-border px-4 text-sm font-semibold hover:border-primary hover:text-primary"
          >
            <Users className="size-4" aria-hidden="true" />
            {teams ? t("league.teamsCount", { count: teams }) : t("league.teams")}
          </Link>
          <Link
            to="/discover"
            search={{ competition: league.name }}
            className="inline-flex h-10 items-center gap-1.5 border border-border px-4 text-sm font-semibold hover:border-primary hover:text-primary"
          >
            <CalendarDays className="size-4" aria-hidden="true" />
            {t("league.matchday")}
          </Link>
        </div>
      </header>

      {psl ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0 space-y-8">
            <PslPreviewList fixtures={fixtures} initial={previews} />
            {goalStats && (
              <PslGoalStats
                stats={goalStats}
                source={tableSource ? { name: tableSource, url: `https://${tableSource}` } : null}
                updatedAt={tableUpdatedAt}
              />
            )}
            <PslTopScorers />
            <PslChampions />
          </div>
          <div className="space-y-6">
            <PslSeasonLeagueCard placement="hub" />
            <PslWeeklyBoard />
            <PslNews items={news} />
            <PslAwards />
          </div>
        </div>
      ) : (
        <FixtureList fixtures={fixtures} />
      )}

      <p className="mt-10">
        <Link
          to="/competitions"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("league.back")}
        </Link>
      </p>
      <RgNotice className="mt-6" />
    </AppShell>
  );
}

function FixtureList({ fixtures }: { fixtures: LeagueFixture[] }) {
  const { t } = useTranslation("competitions");
  return (
    <section aria-labelledby="league-fixtures" className="mt-8">
      <h2 id="league-fixtures" className="text-lg">
        {t("league.fixtures")}
      </h2>
      {fixtures.length === 0 ? (
        <p className="mt-3 border border-dashed border-border p-4 text-sm text-muted-foreground">
          {t("league.noFixtures")}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border border border-border">
          {fixtures.map((f) => (
            <li key={f.id}>
              <Link
                to="/match/$fixtureId"
                params={{ fixtureId: f.id }}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted/40"
              >
                <span className="font-semibold">
                  {f.home} <span className="text-muted-foreground">{t("vs")}</span> {f.away}
                </span>
                <span className="tnum text-xs text-muted-foreground">
                  {formatDate(f.kickoff_at)} · {formatTime(f.kickoff_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
