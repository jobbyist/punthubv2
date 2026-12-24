import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { AuthBottomSheet } from "@/components/auth-bottom-sheet";
import { PslHubBanner } from "@/components/competitions/psl-hub-banner";
import { PslPreviewCard } from "@/components/competitions/psl-preview";
import { AppShell } from "@/components/layout/app-shell";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { NotPlayedNote } from "@/components/match/not-played-note";
import { PslFlagBadges } from "@/components/psl/flag-badges";
import { RgNotice } from "@/components/rg-notice";
import { TeamLogo } from "@/components/team-logo";
import { PSL_NAME } from "@/lib/competitions/directory";
import { formatDate, formatTime } from "@/lib/format";
import type { PslPreview } from "@/lib/competitions/psl-previews.functions";
import type { PublicSplit } from "@/lib/psl/community-split";
import type { UpcomingFixture } from "@/lib/fixtures";

/**
 * What a signed-out visitor (and a search engine) sees on /match/:id. It carries no personal data: the fixture
 * itself and, once enough human members have picked it, aggregate percentages. Members get the full match room.
 */
export function PublicFixture({
  fixture,
  split,
  preview = null,
}: {
  fixture: UpcomingFixture;
  split: PublicSplit | null;
  preview?: PslPreview | null;
}) {
  const { t } = useTranslation("match");
  const { t: tc } = useTranslation("common");
  const [authOpen, setAuthOpen] = useState(false);
  const done = fixture.status === "finished";
  const rows = split
    ? ([
        { key: "home", label: fixture.home, pct: split.home },
        { key: "draw", label: t("crowd.draw"), pct: split.draw },
        { key: "away", label: fixture.away, pct: split.away },
      ] as const)
    : null;
  return (
    <AppShell showAffiliateBanner={false}>
      <Link to="/fixtures" className="text-sm text-muted-foreground hover:text-foreground">
        ← {t("back")}
      </Link>
      <header className="card-surface mt-4 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CompetitionBadge name={fixture.competition} />
          <PslFlagBadges fixture={fixture} />
        </div>
        <h1 className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-base leading-tight sm:text-2xl">
          <span className="flex min-w-0 flex-col items-center gap-2 text-center">
            <TeamLogo
              team={fixture.home}
              sport={fixture.sport}
              size="lg"
              className="size-12 sm:size-14"
            />
            <span className="break-words">{fixture.home}</span>
          </span>
          <span className="text-center font-display text-xs font-bold text-muted-foreground">
            {done && fixture.home_score !== null && fixture.away_score !== null ? (
              <span className="block text-3xl font-extrabold text-foreground tnum">
                {fixture.home_score} – {fixture.away_score}
              </span>
            ) : (
              tc("vs")
            )}
          </span>
          <span className="flex min-w-0 flex-col items-center gap-2 text-center">
            <TeamLogo
              team={fixture.away}
              sport={fixture.sport}
              size="lg"
              className="size-12 sm:size-14"
            />
            <span className="break-words">{fixture.away}</span>
          </span>
        </h1>
        <p className="mt-5 border-t border-border pt-4 text-sm tnum">
          {t("header.kickoff")}: {formatDate(fixture.kickoff_at)} · {formatTime(fixture.kickoff_at)}
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          {t("public.intro", {
            home: fixture.home,
            away: fixture.away,
            competition: fixture.competition,
          })}
        </p>
        <NotPlayedNote reason={fixture.status_reason} sources={fixture.status_sources} />
      </header>

      <section className="card-surface mt-6 p-5" aria-labelledby="public-split-title">
        <h2 id="public-split-title" className="text-lg">
          {t("public.splitTitle")}
        </h2>
        {rows && split ? (
          <>
            <ul className="mt-4 space-y-3">
              {rows.map((r) => (
                <li key={r.key}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold">{r.label}</span>
                    <span className="font-display font-extrabold tnum">{r.pct}%</span>
                  </div>
                  <div className="rounded-full mt-1 h-2 bg-muted" role="presentation">
                    <div className="rounded-full h-2 bg-primary" style={{ width: `${r.pct}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              {t("crowd.from", {
                members: t("crowd.members", { count: split.members }),
                ai: t("crowd.ai", { count: split.ai }),
              })}
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t("public.splitPending")}</p>
        )}
      </section>

      {/* The free PUNT AI preview is public on Betway Premiership matches, so visitors and search engines see it. */}
      {fixture.sport === "soccer" && fixture.competition === PSL_NAME && (
        <>
          <PslPreviewCard fixtureId={fixture.id} initial={preview} className="mt-6" />
          <PslHubBanner placement="match" className="mt-6" />
        </>
      )}

      <section className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setAuthOpen(true)}
          className="rounded-2xl inline-flex h-11 items-center bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
        >
          {done ? t("public.ctaFinished") : t("public.cta")}
        </button>
        <Link
          to="/tables"
          search={{ league: "psl" }}
          className="text-sm font-semibold text-primary underline"
        >
          {t("public.tableLink")}
        </Link>
      </section>
      <p className="mt-3 text-xs text-muted-foreground">{t("public.freeNote")}</p>
      <AuthBottomSheet
        open={authOpen}
        next={`/match/${fixture.id}`}
        onClose={() => setAuthOpen(false)}
      />
      <RgNotice className="mt-6" />
    </AppShell>
  );
}
