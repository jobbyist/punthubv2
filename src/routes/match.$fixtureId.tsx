import { PslHubBanner } from "@/components/competitions/psl-hub-banner";
import { PslPreviewCard } from "@/components/competitions/psl-preview";
import { PSL_NAME } from "@/lib/competitions/directory";
import { RequireAuth } from "@/components/require-auth";
import { DiscoverCta } from "@/components/growth/discover-cta";
import { PastMeetingsCard } from "@/components/match/past-meetings-card";
import { headToHead } from "@/lib/match/form";
import { MatchWriteupCard } from "@/components/match/match-writeup";
import { setPuntAiPageMatch } from "@/lib/punt-ai-events";
import { EmptyState } from "@/components/empty-state";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { CrowdSplit } from "@/components/crowd-split";
import { AffiliateBanner } from "@/components/affiliate";
import { AppShell } from "@/components/layout/app-shell";
import { PickCard } from "@/components/pick-card";
import { MatchPicker } from "@/components/picks/match-picker";
import { MatchMoveStrip } from "@/components/market/match-move-strip";
import { MyMarketCalls } from "@/components/market/my-market-calls";
import { MatchScoreBox } from "@/components/leagues/match-score-box";
import { getPuntPicksAssisted } from "@/lib/puntpicks.functions";
import { FirstPickCoach } from "@/components/first-pick-coach";
import { FestiveJoinCard } from "@/components/growth/festive-join-card";
import { MatchDuels } from "@/components/duels/match-duels";
import { AnalyticsDrawer, puntAiMatchOf } from "@/components/match/analytics-drawer";
import { MatchScoreboard } from "@/components/match/match-scoreboard";
import { MatchTimeline } from "@/components/match/match-timeline";
import { PickReach } from "@/components/match/pick-reach";
import { useInsight } from "@/components/match/live-match-card";
import { useNow } from "@/hooks/use-now";
import { useTeamForms } from "@/hooks/use-team-forms";
import { rememberRef } from "@/lib/ref-store";
import { useSession } from "@/components/session";
import { PublicFixture } from "@/components/psl/public-fixture";
import { getPublicFixtureSplit } from "@/lib/psl/public-fixture.functions";
import { getPslPreviews } from "@/lib/competitions/psl-previews.functions";
import { headT } from "@/lib/i18n/head";
import { trackEvent } from "@/lib/analytics";
import { fetchFixture, fetchPicksForFixture, type PickRow } from "@/lib/pick-data";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/match/$fixtureId")({
  validateSearch: (search: Record<string, unknown>): { ref?: string } =>
    typeof search["ref"] === "string" && search["ref"] ? { ref: search["ref"].slice(0, 32) } : {},
  loader: async ({ params }) => {
    if (!UUID.test(params.fixtureId)) throw notFound();
    const fixture = await fetchFixture(params.fixtureId);
    if (!fixture) throw notFound();
    const [split, previews] = await Promise.all([
      getPublicFixtureSplit({ data: { fixtureId: params.fixtureId } }).catch(() => null),
      // The free PSL preview is part of the page's first HTML, so search engines can read it.
      fixture.sport === "soccer" && fixture.competition === PSL_NAME
        ? getPslPreviews({ data: { fixtureIds: [fixture.id], language: "en" } }).catch(() => [])
        : Promise.resolve([]),
    ]);
    return { fixture, split, preview: previews[0] ?? null };
  },
  head: ({ match, loaderData, params }) => {
    const t = headT(match.context.locale, "match");
    const f = loaderData?.fixture;
    if (!f) return { meta: [{ title: t("meta.notFound") }] };
    const vars = { home: f.home, away: f.away, competition: f.competition };
    return {
      links: [{ rel: "canonical", href: `https://puntr.co.za/match/${params.fixtureId}` }],
      meta: [
        { title: t("meta.title", vars) },
        { name: "description", content: t("meta.description", vars) },
        { property: "og:title", content: t("meta.title", vars) },
        { property: "og:description", content: t("meta.description", vars) },
        { property: "og:url", content: `https://puntr.co.za/match/${params.fixtureId}` },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SportsEvent",
            name: `${f.home} v ${f.away}`,
            sport: "Association football",
            startDate: f.kickoff_at,
            url: `https://puntr.co.za/match/${params.fixtureId}`,
            eventStatus:
              f.status === "postponed"
                ? "https://schema.org/EventPostponed"
                : f.status === "cancelled"
                  ? "https://schema.org/EventCancelled"
                  : "https://schema.org/EventScheduled",
            homeTeam: { "@type": "SportsTeam", name: f.home },
            awayTeam: { "@type": "SportsTeam", name: f.away },
            superEvent: { "@type": "SportsEvent", name: f.competition },
            inLanguage: "en-ZA",
          }),
        },
      ],
    };
  },
  notFoundComponent: MatchNotFound,
  component: MatchEntry,
});

/** Signed-out visitors (and search engines) get the public fixture page; members get the match room. */
function MatchEntry() {
  const { loading, isSignedIn } = useSession();
  const { fixture, split, preview } = Route.useLoaderData();
  if (!isSignedIn && (!loading || typeof window === "undefined")) {
    return <PublicFixture fixture={fixture} split={split} preview={preview} />;
  }
  return (
    <RequireAuth>
      <Match />
    </RequireAuth>
  );
}

function MatchNotFound() {
  const { t } = useTranslation("match");
  return (
    <AppShell>
      <h1 className="text-2xl">{t("notFound.title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("notFound.body")}</p>
      <Link to="/predictions" className="mt-4 inline-block text-sm text-primary underline">
        {t("notFound.cta")}
      </Link>
    </AppShell>
  );
}

function Match() {
  const { t } = useTranslation("match");
  const { fixture, preview } = Route.useLoaderData();
  const [drawer, setDrawer] = useState(false);
  const { forms, rows } = useTeamForms([fixture.home, fixture.away]);
  const insight = useInsight(fixture.home, fixture.away, forms);
  const now = useNow();
  const { ref } = Route.useSearch();
  // A shared pick link carries the sharer's invite code, kept until the visitor joins.
  useEffect(() => rememberRef(ref), [ref]);
  useEffect(() => {
    trackEvent("fixture_viewed", {
      fixture_id: fixture.id,
      sport: fixture.sport,
      competition: fixture.competition,
    });
  }, [fixture.id, fixture.sport, fixture.competition]);

  // The PUNT AI tab opens on this match while its page is open.
  useEffect(() => {
    if (fixture.sport !== "soccer") return;
    setPuntAiPageMatch(puntAiMatchOf(fixture));
    return () => setPuntAiPageMatch(null);
  }, [fixture]);

  const [picks, setPicks] = useState<PickRow[] | null>(null);
  const [assisted, setAssisted] = useState<Set<string>>(new Set());
  useEffect(() => {
    const ids = (picks ?? []).map((p) => p.id).slice(0, 200);
    if (ids.length === 0) return;
    let live = true;
    void getPuntPicksAssisted({ data: { predictionIds: ids } })
      .then((found) => live && setAssisted(new Set(found)))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [picks]);

  const load = useCallback(async () => {
    try {
      setPicks(await fetchPicksForFixture(fixture.id));
    } catch (error) {
      console.error("picks load failed", error);
    }
  }, [fixture.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const teams = { home: fixture.home, away: fixture.away };
  const started = now !== null && Date.parse(fixture.kickoff_at) <= now.getTime();
  const openFacts = () => {
    setDrawer(true);
    trackEvent("pfie_insight_opened", {
      fixture_id: fixture.id,
      sport: fixture.sport,
      competition: fixture.competition,
    });
  };

  return (
    <AppShell showAffiliateBanner={false}>
      <MatchScoreboard fixture={fixture} onFacts={openFacts} />
      {insight && fixture.status === "scheduled" && (
        <p className="mt-3 px-1 text-sm text-muted-foreground">{insight}</p>
      )}
      <AnalyticsDrawer
        fixture={fixture}
        open={drawer}
        onOpenChange={setDrawer}
        forms={forms}
        rows={rows}
      />

      <div className="mt-4 space-y-4 sm:space-y-6">
        <FirstPickCoach
          open={fixture.status === "scheduled" && Date.parse(fixture.kickoff_at) > Date.now()}
        />
        {started && picks && picks.length > 0 && <CrowdSplit picks={picks} teams={teams} />}
        {started && <MatchTimeline fixture={fixture} />}
        {started && fixture.sport === "soccer" && <MyMarketCalls fixture={fixture} />}
        {fixture.sport === "soccer" && fixture.status === "scheduled" && !started && (
          <MatchMoveStrip fixtureId={fixture.id} />
        )}
        <div id="pick" className="scroll-mt-24">
          <MatchPicker fixture={fixture} onPosted={() => void load()} />
        </div>
        {!started && fixture.status === "scheduled" && <PickReach />}
        <MatchDuels
          fixture={fixture}
          open={
            fixture.status === "scheduled" &&
            Date.parse(fixture.kickoff_at) > Date.now() + 5 * 60_000
          }
        />
        <FestiveJoinCard placement="match" className="mb-4" />
        {fixture.sport === "soccer" && fixture.competition === PSL_NAME && (
          <>
            <PslPreviewCard fixtureId={fixture.id} initial={preview} />
            <PslHubBanner placement="match" />
          </>
        )}
        {fixture.sport === "soccer" && (
          <div id="meetings" className="scroll-mt-24">
            <PastMeetingsCard
              fixture={fixture}
              recorded={headToHead(rows, fixture.home, fixture.away)}
            />
          </div>
        )}
        {fixture.sport === "soccer" && fixture.competition !== PSL_NAME && (
          <div id="writeup" className="scroll-mt-24">
            <MatchWriteupCard fixtureId={fixture.id} />
          </div>
        )}
        <MatchScoreBox fixture={fixture} />
        <DiscoverCta placement="match_room" />

        {!started && picks && <CrowdSplit picks={picks} teams={teams} />}

        <section aria-labelledby="picks-title">
          <h2 id="picks-title" className="mb-3 text-lg">
            {t("picks.title")}
          </h2>

          {picks && picks.length === 0 && (
            <EmptyState art="pitch" title={t("picks.title")} body={t("picks.empty")} />
          )}
          <div className="space-y-4">
            {[...(picks ?? [])].reverse().map((p) => (
              <PickCard
                key={p.id}
                pick={p}
                teams={teams}
                kickoff={fixture.kickoff_at}
                assisted={assisted.has(p.id)}
              />
            ))}
          </div>
        </section>
        <AffiliateBanner label="match-detail" />
      </div>
    </AppShell>
  );
}
