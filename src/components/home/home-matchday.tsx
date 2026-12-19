import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Radio } from "lucide-react";
import { useTranslation } from "react-i18next";

import { FixtureCard, KickoffMeta } from "@/components/fixture-card";
import { LiveScoreBadge, useLiveDisplay } from "@/components/live-score";
import { LatestResults } from "@/components/predictions/hub";
import { trackEvent } from "@/lib/analytics";
import type { UpcomingFixture } from "@/lib/fixtures";
import { formatDate, formatTime } from "@/lib/format";
import { homeFixturePhase } from "@/lib/home-matchday";

function HomeFixture({ f }: { f: UpcomingFixture }) {
  const { t } = useTranslation("home");
  const { t: tc } = useTranslation("common");
  const display = useLiveDisplay(f.id, f.status, f.kickoff_at);
  const phase = homeFixturePhase(
    f.status,
    display?.kind === "score" ? { kind: "score", state: display.row.state } : display,
  );
  const score =
    display?.kind === "score"
      ? { home: display.row.home_score, away: display.row.away_score }
      : undefined;
  return (
    <Link
      to="/match/$fixtureId"
      params={{ fixtureId: f.id }}
      onClick={() => trackEvent("home_matchday_clicked", { destination: "match", kind: phase })}
      className="block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <FixtureCard
        className="h-full"
        home={f.home}
        away={f.away}
        sport={f.sport}
        sportLabel={tc(`sport.${f.sport}`)}
        competition={f.competition}
        status={phase === "live" ? "live" : phase === "finished" ? "final" : "upcoming"}
        statusLabel={phase === "live" ? t("matchday.live") : t("matchday.fullTime")}
        time={formatTime(f.kickoff_at)}
        score={phase === "upcoming" ? undefined : score}
        vsLabel={tc("vs")}
        pill={
          phase === "upcoming" ? (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              {t("matchday.upcoming")}
            </span>
          ) : undefined
        }
        footer={
          display ? (
            <LiveScoreBadge display={display} homeName={f.home} awayName={f.away} />
          ) : (
            <KickoffMeta label={formatDate(f.kickoff_at)} />
          )
        }
      />
    </Link>
  );
}

/**
 * The homepage's matchday block: the next fixtures with an unmistakable Live / Upcoming / Full-time state, the latest
 * verified results beside them, and one-tap routes into the Matchday Hub and Live Scores. Uses the same fixture and
 * live-score data as the rest of Puntr; nothing is fetched from a new source.
 */
export function HomeMatchday({
  fixtures,
  failed,
}: {
  fixtures: UpcomingFixture[];
  failed: boolean;
}) {
  const { t } = useTranslation("home");
  const liveCount = fixtures.filter((f) => f.status === "live").length;
  const linkClass =
    "inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
  return (
    <section aria-labelledby="home-matchday-title" className="mt-12 sm:mt-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
            {t("matchday.eyebrow")}
          </p>
          <h2 id="home-matchday-title" className="mt-1 text-xl sm:text-2xl">
            {t("next.title")}
          </h2>
        </div>
        <nav aria-label={t("matchday.navLabel")} className="flex flex-wrap gap-2">
          <Link
            to="/live-scores"
            className={linkClass}
            onClick={() => trackEvent("home_matchday_clicked", { destination: "live_scores" })}
          >
            <Radio className="size-3.5 text-primary" aria-hidden />
            {t("matchday.liveScores")}
            {liveCount > 0 && (
              <span className="rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground tnum">
                {liveCount}
              </span>
            )}
          </Link>
          <Link
            to="/discover"
            className={linkClass}
            onClick={() => trackEvent("home_matchday_clicked", { destination: "discover" })}
          >
            {t("matchday.hub")} <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </nav>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {fixtures.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2">
              {fixtures.map((f, i) => (
                // Phones show the first two so the results and the rest of the page stay within reach.
                <li key={f.id} className={i < 2 ? "min-w-0" : "hidden min-w-0 sm:block"}>
                  <HomeFixture f={f} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="card-surface flex h-full min-h-48 flex-col items-start justify-center gap-3 p-6">
              <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                <CalendarDays className="size-5" aria-hidden />
              </span>
              <p className="font-semibold">
                {failed ? t("matchday.errorTitle") : t("matchday.emptyTitle")}
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {failed ? t("matchday.errorBody") : t("matchday.emptyBody")}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link to="/fixtures" className={linkClass}>
                  {t("next.all")}
                </Link>
                <Link to="/results" className={linkClass}>
                  {t("matchday.results")}
                </Link>
              </div>
            </div>
          )}
        </div>
        <LatestResults />
      </div>
    </section>
  );
}
