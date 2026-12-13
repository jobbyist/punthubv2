import { useTranslation } from "react-i18next";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, CalendarClock } from "lucide-react";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { LiveScoreLabel, useLiveNowFixtures, useStateText } from "@/components/live-score";
import { TeamLogo } from "@/components/team-logo";
import { useLiveScores, useLiveScoresRefresh } from "@/lib/live-scores/client";
import { scoreText } from "@/lib/live-scores/core";
import { headT } from "@/lib/i18n/head";

export const Route = createFileRoute("/live-scores")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "pages");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/live-scores" }],
      meta: [
        { title: t("liveScores.meta.title") },
        { name: "description", content: t("liveScores.meta.description") },
      ],
    };
  },
  component: LiveScoresPage,
});

function LiveScoresPage() {
  const { t } = useTranslation("pages");
  const { t: tc } = useTranslation("common");
  const stateText = useStateText();
  useLiveScoresRefresh();
  const { enabled } = useLiveScores();
  const items = useLiveNowFixtures();
  return (
    <AppShell>
      <PageHeading art="radar" title={t("liveScores.title")} subtitle={t("liveScores.subtitle")} />
      <section className="card-surface overflow-hidden">
        <div className="border-b border-border p-5 sm:p-6">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary">
            <Activity className="size-4" /> {t("liveScores.eyebrow")}
          </span>
          <h2 className="mt-3 flex flex-wrap items-center gap-2 text-xl font-bold">
            {t("liveScores.heading")}
            <LiveScoreLabel />
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t("liveScores.body")}
          </p>
        </div>
        <div className="p-5 sm:p-6">
          {enabled === false ? (
            <p className="text-sm text-muted-foreground">{tc("liveScore.page.switchedOff")}</p>
          ) : items.length === 0 ? (
            <div>
              <p className="font-semibold">{tc("liveScore.page.empty")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{tc("liveScore.page.emptyBody")}</p>
              <Button asChild variant="outline" className="mt-4">
                <Link to="/fixtures">{tc("liveScore.page.seeFixtures")}</Link>
              </Button>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {items.map(({ fixture, row }) => (
                <li key={fixture.id}>
                  <Link
                    to="/match/$fixtureId"
                    params={{ fixtureId: fixture.id }}
                    className="block border border-border p-4 hover:border-primary"
                  >
                    <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">
                      {fixture.competition}
                    </span>
                    <span className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm font-semibold">
                      <span className="flex min-w-0 items-center gap-2">
                        <TeamLogo team={fixture.home} sport="soccer" size="sm" className="size-6" />
                        <span className="truncate">{fixture.home}</span>
                      </span>
                      <span className="font-display text-lg font-extrabold tnum text-primary">
                        {scoreText(row)}
                      </span>
                      <span className="flex min-w-0 items-center justify-end gap-2">
                        <span className="truncate">{fixture.away}</span>
                        <TeamLogo team={fixture.away} sport="soccer" size="sm" className="size-6" />
                      </span>
                    </span>
                    <span className="mt-2 block text-xs text-muted-foreground">
                      {stateText(row.state, row.minute)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="grid gap-4 border-t border-border p-5 sm:grid-cols-2 sm:p-6">
          <div className="border border-border p-4">
            <CalendarClock className="size-5 text-primary" />
            <h3 className="mt-3 font-semibold">{t("liveScores.fixtures.title")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("liveScores.fixtures.body")}</p>
            <Button asChild variant="outline" className="mt-4">
              <Link to="/results">{t("liveScores.fixtures.cta")}</Link>
            </Button>
          </div>
          <div className="border border-border p-4">
            <Activity className="size-5 text-primary" />
            <h3 className="mt-3 font-semibold">{t("liveScores.data.title")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("liveScores.data.body")}</p>
            <Button asChild variant="outline" className="mt-4">
              <Link to="/feedback">{t("liveScores.data.cta")}</Link>
            </Button>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
