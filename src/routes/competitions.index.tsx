import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, BrainCircuit, CalendarDays, Search, Table2, Trophy, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { FavouriteLeagueButton } from "@/components/competitions/favourite-button";
import { AppShell } from "@/components/layout/app-shell";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { FilterChips, type FilterChip } from "@/components/match/filter-chips";
import { HeroBackdrop } from "@/components/motion/hero-backdrop";
import { RgNotice } from "@/components/rg-notice";
import { Input } from "@/components/ui/input";
import {
  competitionSlug,
  DIRECTORY_URL,
  directoryCompetitions,
  FEATURED_COMPETITION,
  SITE_URL,
} from "@/lib/competitions/directory";
import {
  useCompetitionFavourites,
  type CompetitionFavourites,
} from "@/lib/competitions/favourites";
import { headT } from "@/lib/i18n/head";
import { REGIONS, type CompetitionRegion } from "@/lib/match/competition-meta";
import { fetchSoccerCoverage, type CompetitionLive } from "@/lib/sports/coverage-data";

type LeagueFilter = CompetitionRegion | "favourites";

interface Search {
  q?: string;
  /** Region chip or "favourites" (named `show`, not `region`, so it never clashes with /fixtures' `region`). */
  show?: LeagueFilter;
}

type SearchPatch = { q?: string | undefined; show?: LeagueFilter | undefined };

export const Route = createFileRoute("/competitions/")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const out: Search = {};
    if (typeof s["q"] === "string" && s["q"].trim()) out.q = s["q"].slice(0, 60);
    const r = s["show"];
    if (r === "favourites" || (typeof r === "string" && (REGIONS as string[]).includes(r)))
      out.show = r as LeagueFilter;
    return out;
  },
  loader: async () => {
    const coverage = await fetchSoccerCoverage();
    const live = new Map(coverage.competitions.map((c) => [c.key, c]));
    // Directory order: Betway Premiership first, then the shared coverage order.
    const leagues = directoryCompetitions()
      .map((c) => live.get(c.key))
      .filter((c): c is CompetitionLive => Boolean(c));
    return { leagues, totals: coverage.totals };
  },
  head: ({ match, loaderData }) => {
    const t = headT(match.context.locale, "competitions");
    const leagues = loaderData?.leagues ?? [];
    return {
      links: [{ rel: "canonical", href: DIRECTORY_URL }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.title") },
        { property: "og:description", content: t("meta.description") },
        { property: "og:type", content: "website" },
        { property: "og:url", content: DIRECTORY_URL },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "CollectionPage",
                name: t("meta.title"),
                description: t("meta.description"),
                url: DIRECTORY_URL,
                inLanguage: "en-ZA",
                isPartOf: { "@type": "WebSite", name: "Puntr", url: `${SITE_URL}/` },
                mainEntity: {
                  "@type": "ItemList",
                  numberOfItems: leagues.length,
                  itemListElement: leagues.map((c, i) => ({
                    "@type": "ListItem",
                    position: i + 1,
                    url: `${DIRECTORY_URL}/${competitionSlug(c.name)}`,
                    item: {
                      "@type": "SportsOrganization",
                      name: c.name,
                      sport: "Football",
                      url: `${DIRECTORY_URL}/${competitionSlug(c.name)}`,
                    },
                  })),
                },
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
                ],
              },
            ],
          }),
        },
      ],
    };
  },
  component: LeagueDirectory,
});

function LeagueDirectory() {
  const { t } = useTranslation("competitions");
  const reduce = useReducedMotion();
  const { leagues, totals } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/competitions/" });
  const favourites = useCompetitionFavourites();
  const q = search.q ?? "";
  const region = search.show ?? "all";

  const featured = leagues.find((c) => c.key === FEATURED_COMPETITION);
  const rest = leagues.filter((c) => c.key !== FEATURED_COMPETITION);

  const chips: FilterChip[] = useMemo(() => {
    const list: FilterChip[] = [{ key: "all", label: t("filters.all"), count: rest.length }];
    if (favourites.isSignedIn)
      list.push({
        key: "favourites",
        label: t("filters.favourites"),
        count: rest.filter((c) => favourites.isFavourite(c.key)).length,
      });
    for (const r of REGIONS) {
      const count = rest.filter((c) => c.region === r).length;
      if (count) list.push({ key: r, label: t(`region.${r}`), count });
    }
    return list;
  }, [rest, favourites, t]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return rest.filter((c) => {
      if (region === "favourites" && !favourites.isFavourite(c.key)) return false;
      if (region !== "all" && region !== "favourites" && c.region !== region) return false;
      if (n && !c.name.toLowerCase().includes(n) && !c.short.toLowerCase().includes(n))
        return false;
      return true;
    });
  }, [rest, q, region, favourites]);

  const setSearch = (patch: SearchPatch) =>
    void navigate({
      search: (prev): Search => {
        const merged = { ...prev, ...patch };
        const next: Search = {};
        if (merged.q) next.q = merged.q;
        if (merged.show) next.show = merged.show;
        return next;
      },
      replace: true,
      resetScroll: false,
    });

  return (
    <AppShell>
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-muted-foreground">
        <Link to="/" className="hover:underline">
          Puntr
        </Link>{" "}
        / <span aria-current="page">{t("breadcrumb")}</span>
      </nav>

      <header className="relative isolate -mx-4 overflow-hidden border-b border-border px-4 pb-8 pt-4 sm:-mx-6 sm:px-6">
        <HeroBackdrop variant="grid" />
        <p className="inline-flex items-center gap-2 border border-primary/30 bg-primary-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary">
          <Trophy className="size-3.5" aria-hidden="true" />
          {t("eyebrow")}
        </p>
        <h1 className="mt-4 text-[clamp(2.2rem,5.5vw,3.4rem)] leading-[1.02]">{t("title")}</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">{t("lead")}</p>
        <dl className="mt-6 flex flex-wrap gap-6 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">{t("stats.leagues")}</dt>
            <dd className="font-display text-2xl font-extrabold tnum">{leagues.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t("stats.fixtures")}</dt>
            <dd className="font-display text-2xl font-extrabold tnum">{totals.upcoming}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t("stats.tables")}</dt>
            <dd className="font-display text-2xl font-extrabold tnum">{totals.tables}</dd>
          </div>
          {favourites.isSignedIn && (
            <div>
              <dt className="text-xs text-muted-foreground">{t("stats.favourites")}</dt>
              <dd className="font-display text-2xl font-extrabold tnum">
                {favourites.keys.length}
              </dd>
            </div>
          )}
        </dl>
      </header>

      {featured && <FeaturedLeague league={featured} favourites={favourites} />}

      <div className="sticky top-14 z-20 -mx-4 mt-8 space-y-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <label className="relative block">
          <span className="sr-only">{t("search.label")}</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={q}
            onChange={(e) => setSearch({ q: e.target.value })}
            placeholder={t("search.placeholder")}
            className="h-11 pl-9 pr-9"
            enterKeyHint="search"
            autoComplete="off"
          />
          {q && (
            <button
              type="button"
              onClick={() => setSearch({ q: "" })}
              className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center text-muted-foreground hover:text-foreground"
              aria-label={t("search.clear")}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </label>
        <FilterChips
          id="league-region"
          chips={chips}
          active={region}
          onSelect={(k) => setSearch({ show: k === "all" ? undefined : (k as LeagueFilter) })}
          label={t("filters.label")}
        />
      </div>

      <p className="mt-4 text-xs text-muted-foreground" aria-live="polite">
        {t("count", { count: shown.length })}
      </p>

      {shown.length === 0 ? (
        <div className="mt-6 card-surface p-6 text-center">
          <p className="font-semibold">{t("empty.title")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {region === "favourites" ? t("empty.favourites") : t("empty.body")}
          </p>
        </div>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {shown.map((league, i) => (
              <motion.li
                key={league.key}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.3, delay: reduce ? 0 : Math.min(i, 12) * 0.025 }}
              >
                <LeagueCard league={league} favourites={favourites} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <section className="mt-10 card-surface p-5 text-sm">
        <h2 className="text-lg">{t("about.title")}</h2>
        <p className="mt-2 text-muted-foreground">{t("about.body")}</p>
        <p className="mt-2 text-muted-foreground">
          {t("about.more")}{" "}
          <Link to="/teams" className="font-semibold text-primary hover:underline">
            {t("about.teams")}
          </Link>
        </p>
      </section>
      <RgNotice className="mt-6" />
    </AppShell>
  );
}

/** The Betway Premiership, highlighted above the directory: the way into the PSL hub. */
function FeaturedLeague({
  league,
  favourites,
}: {
  league: CompetitionLive;
  favourites: CompetitionFavourites;
}) {
  const { t } = useTranslation("competitions");
  const slug = competitionSlug(league.name);
  return (
    <section
      aria-labelledby="featured-league"
      className="relative mt-6 border-2 border-ink bg-card"
    >
      <div className="flex flex-wrap items-center gap-3 rounded-t-lg border-b-4 border-primary bg-ink p-4 text-ink-foreground sm:p-5">
        <CompetitionBadge name={league.name} showName={false} />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-primary">
            {t("featured.kicker")}
          </p>
          <h2 id="featured-league" className="font-display text-xl font-extrabold sm:text-2xl">
            {league.name}
          </h2>
        </div>
        <FavouriteLeagueButton
          competition={league}
          favourites={favourites}
          source="directory_featured"
          size="md"
          className="border-ink-foreground/30"
        />
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:p-5">
        <div>
          <p className="text-sm text-muted-foreground">{t("featured.body")}</p>
          <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
            <li className="flex items-center gap-2">
              <Trophy className="size-4 text-primary" aria-hidden="true" />
              {t("featured.season")}
            </li>
            <li className="flex items-center gap-2">
              <Table2 className="size-4 text-primary" aria-hidden="true" />
              {t("featured.weekly")}
            </li>
            <li className="flex items-center gap-2">
              <BrainCircuit className="size-4 text-primary" aria-hidden="true" />
              {t("featured.previews")}
            </li>
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            {league.upcoming
              ? t("card.fixtures", { count: league.upcoming })
              : t("card.noFixtures")}
          </p>
        </div>
        <Link
          to="/competitions/$slug"
          params={{ slug }}
          className="inline-flex h-11 items-center justify-center gap-2 self-end bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          {t("featured.cta")}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function LeagueCard({
  league,
  favourites,
}: {
  league: CompetitionLive;
  favourites: CompetitionFavourites;
}) {
  const { t } = useTranslation("competitions");
  const slug = competitionSlug(league.name);
  return (
    <div className="card-surface group relative flex h-full items-center gap-3 p-3 transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-glow">
      <CompetitionBadge name={league.name} showName={false} />
      <span className="min-w-0 flex-1">
        <Link
          to="/competitions/$slug"
          params={{ slug }}
          className="block truncate font-display text-sm font-bold after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {league.name}
          {league.isNew && (
            <span className="ml-1.5 align-middle text-[9px] font-bold uppercase tracking-wide text-primary">
              {t("new")}
            </span>
          )}
        </Link>
        <span className="block truncate text-[11px] text-muted-foreground">
          {t(`region.${league.region}`)}
          {league.tableListed ? ` · ${t("card.table")}` : ""}
        </span>
        <span className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
          <CalendarDays className="size-3" aria-hidden="true" />
          {league.upcoming ? t("card.fixtures", { count: league.upcoming }) : t("card.noFixtures")}
        </span>
      </span>
      <FavouriteLeagueButton
        competition={league}
        favourites={favourites}
        source="directory_card"
        className="relative z-10"
      />
    </div>
  );
}
