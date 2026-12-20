import { PuntAiLink } from "@/components/punt-ai";
import { PslHubBanner } from "@/components/competitions/psl-hub-banner";
import { PslPreviewCard } from "@/components/competitions/psl-preview";
import { PSL_NAME } from "@/lib/competitions/directory";
import { RequireAuth } from "@/components/require-auth";
import { DiscoverCta } from "@/components/growth/discover-cta";
import { MatchWriteupCard } from "@/components/match/match-writeup";
import { setPuntAiPageMatch } from "@/lib/punt-ai-events";
import { EmptyState } from "@/components/empty-state";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BrainCircuit } from "lucide-react";

import { CrowdSplit } from "@/components/crowd-split";
import { AffiliateBanner } from "@/components/affiliate";
import { AppShell } from "@/components/layout/app-shell";
import { PickCard } from "@/components/pick-card";
import { PickForm } from "@/components/pick-form";
import { MatchScoreBox } from "@/components/leagues/match-score-box";
import { getPuntPicksAssisted } from "@/lib/puntpicks.functions";
import { FirstPickCoach } from "@/components/first-pick-coach";
import { FestiveJoinCard } from "@/components/growth/festive-join-card";
import { MatchDuels } from "@/components/duels/match-duels";
import { AnalyticsDrawer, puntAiMatchOf } from "@/components/match/analytics-drawer";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { FormGuide } from "@/components/match/form-guide";
import { KickoffPill } from "@/components/match/kickoff-pill";
import { SlipConverterNudge } from "@/components/match/slip-converter-nudge";
import { useInsight } from "@/components/match/live-match-card";
import { TeamLogo } from "@/components/team-logo";
import { useNow } from "@/hooks/use-now";
import { useTeamForms } from "@/hooks/use-team-forms";
import { rememberRef } from "@/lib/ref-store";
import { useSession } from "@/components/session";
import { PslFlagBadges } from "@/components/psl/flag-badges";
import { NotPlayedNote } from "@/components/match/not-played-note";
import { PublicFixture } from "@/components/psl/public-fixture";
import { getPublicFixtureSplit } from "@/lib/psl/public-fixture.functions";
import { getPslPreviews } from "@/lib/competitions/psl-previews.functions";
import { formatDate, formatTime } from "@/lib/format";
import { headT } from "@/lib/i18n/head";
import { trackEvent } from "@/lib/analytics";
import { fetchFixture, fetchPicksForFixture, type PickRow } from "@/lib/pick-data";
import { countdownTo, formatSpan } from "@/lib/picks";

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
  const { t: tc } = useTranslation("common");
  const { t: tm } = useTranslation("matchcard");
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
  const countdown = now ? countdownTo(fixture.kickoff_at, now) : null;
  const statusLabel =
    fixture.status === "live"
      ? t("header.live")
      : fixture.status === "finished"
        ? t("header.finished")
        : fixture.status === "postponed" ||
            fixture.status === "abandoned" ||
            fixture.status === "cancelled"
          ? t(`header.${fixture.status}`)
          : null;

  return (
    <AppShell showAffiliateBanner={false}>
      <Link to="/discover" className="text-sm text-muted-foreground hover:text-foreground">
        ← {t("back")}
      </Link>
      {fixture.sport === "soccer" && (
        <PuntAiLink
          match={puntAiMatchOf(fixture)}
          className="float-right inline-flex items-center gap-1.5 border border-border px-3 py-1.5 text-xs font-bold hover:border-primary"
        />
      )}

      <header className="card-surface relative isolate mt-4 overflow-hidden p-5 sm:p-7">
        <div
          className="dot-grid absolute inset-0 -z-10 opacity-50"
          style={{
            maskImage: "radial-gradient(ellipse at top, black 10%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse at top, black 10%, transparent 70%)",
          }}
          aria-hidden="true"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            <CompetitionBadge name={fixture.competition} />
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
              {tc(`sport.${fixture.sport}`)}
            </span>
            <PslFlagBadges fixture={fixture} />
          </span>
          <KickoffPill
            kickoff={fixture.kickoff_at}
            status={fixture.status}
            fixtureId={fixture.id}
            home={fixture.home}
            away={fixture.away}
          />
        </div>
        {/* One heading for the page; the two team names are parts of it. */}
        <h1 className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-base leading-tight sm:text-2xl">
          <span className="puntr-rise flex min-w-0 flex-col items-center gap-2 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-gradient-to-b from-muted to-transparent ring-1 ring-border sm:size-20">
              <TeamLogo
                team={fixture.home}
                sport={fixture.sport}
                size="lg"
                className="size-11 sm:size-14"
              />
            </span>
            <span className="break-words">{fixture.home}</span>
            <FormGuide team={fixture.home} entries={forms[fixture.home]?.entries} size="md" />
          </span>
          <span className="text-center">
            {fixture.status === "finished" &&
            fixture.home_score !== null &&
            fixture.away_score !== null ? (
              <span className="puntr-pop block font-display text-3xl font-extrabold tnum sm:text-4xl">
                {fixture.home_score} – {fixture.away_score}
              </span>
            ) : (
              <span className="block text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                {tc("vs")}
              </span>
            )}
          </span>
          <span
            className="puntr-rise flex min-w-0 flex-col items-center gap-2 text-center"
            style={{ ["--i" as string]: 1 }}
          >
            <span className="grid size-16 place-items-center rounded-full bg-gradient-to-b from-muted to-transparent ring-1 ring-border sm:size-20">
              <TeamLogo
                team={fixture.away}
                sport={fixture.sport}
                size="lg"
                className="size-11 sm:size-14"
              />
            </span>
            <span className="break-words">{fixture.away}</span>
            <FormGuide team={fixture.away} entries={forms[fixture.away]?.entries} size="md" />
          </span>
        </h1>
        {insight && (
          <p className="mx-auto mt-5 max-w-xl rounded-lg bg-muted/60 px-3 py-2 text-center text-xs text-muted-foreground">
            {insight}
          </p>
        )}
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => {
              setDrawer(true);
              trackEvent("pfie_insight_opened", {
                fixture_id: fixture.id,
                sport: fixture.sport,
                competition: fixture.competition,
              });
            }}
            aria-haspopup="dialog"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
          >
            <BrainCircuit className="size-4 text-primary" aria-hidden="true" />
            {tm("actions.analytics")}
          </button>
        </div>
        <p className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-sm">
          <span className="tnum">
            {t("header.kickoff")}: {formatDate(fixture.kickoff_at)} ·{" "}
            {formatTime(fixture.kickoff_at)}
          </span>
          {statusLabel ? (
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
              {statusLabel}
            </span>
          ) : (
            countdown?.state === "open" && (
              <span className="font-semibold text-primary tnum">
                {t("countdown.locksIn", { span: formatSpan(countdown) })}
              </span>
            )
          )}
        </p>
        <NotPlayedNote reason={fixture.status_reason} sources={fixture.status_sources} />
      </header>
      <AnalyticsDrawer
        fixture={fixture}
        open={drawer}
        onOpenChange={setDrawer}
        forms={forms}
        rows={rows}
      />

      <nav
        aria-label="Match sections"
        className="sticky top-0 z-30 -mx-1 mt-4 flex gap-2 overflow-x-auto rounded-xl border border-border bg-background/95 p-2 shadow-sm backdrop-blur sm:mx-0"
      >
        <a
          href="#match-picker"
          className="shrink-0 rounded-lg bg-primary px-4 py-2 text-xs font-extrabold text-primary-foreground"
        >
          Make a pick
        </a>
        <a
          href="#match-community"
          className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted"
        >
          Community
        </a>
        <a
          href="#match-details"
          className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted"
        >
          Match info
        </a>
      </nav>
      <div className="mt-5 space-y-6">
        <MatchDuels
          fixture={fixture}
          open={
            fixture.status === "scheduled" &&
            Date.parse(fixture.kickoff_at) > Date.now() + 5 * 60_000
          }
        />
        <section
          aria-label="Make your match prediction"
          className="scroll-mt-24 rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/5 via-background to-background p-2 sm:p-3"
        >
          <div className="mb-2 flex items-center justify-between gap-3 px-2 pt-2">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                YOUR CALL
              </p>
              <h2 className="text-lg font-black">Make your pick</h2>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold text-primary">
              LOCKS AT KICK-OFF
            </span>
          </div>
          <PickForm fixture={fixture} onPosted={() => void load()} />
        </section>
        <FestiveJoinCard placement="match" className="mb-2" />
        <FirstPickCoach
          open={fixture.status === "scheduled" && Date.parse(fixture.kickoff_at) > Date.now()}
        />
        {fixture.sport === "soccer" && fixture.competition === PSL_NAME && (
          <>
            <PslPreviewCard fixtureId={fixture.id} initial={preview} />
            <PslHubBanner placement="match" />
          </>
        )}
        {fixture.sport === "soccer" && fixture.competition !== PSL_NAME && (
          <MatchWriteupCard fixtureId={fixture.id} />
        )}
        <MatchScoreBox fixture={fixture} />
        <SlipConverterNudge source="match_room" />
        <DiscoverCta placement="match_room" />

        <section
          id="match-community"
          className="scroll-mt-24 space-y-4"
          aria-label="Community picks"
        >
          {picks && <CrowdSplit picks={picks} teams={teams} />}
        </section>

        <section id="match-details" className="scroll-mt-24" aria-labelledby="picks-title">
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
      {fixture.status === "scheduled" && Date.parse(fixture.kickoff_at) > Date.now() && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_-18px_rgba(0,0,0,0.45)] backdrop-blur sm:hidden">
          <a
            href="#match-picker"
            className="flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-black text-primary-foreground shadow-lg shadow-primary/20"
          >
            Make your pick{" "}
            <span aria-hidden="true" className="ml-2">
              ↑
            </span>
          </a>
        </div>
      )}
    </AppShell>
  );
}
