import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PitchLines } from "@/components/feature/feature-hero";
import { LiveScoreLabel, useLiveDisplay, useStateText } from "@/components/live-score";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { PickLine } from "@/components/match/live-match-card";
import { NotPlayedNote } from "@/components/match/not-played-note";
import { PslFlagBadges } from "@/components/psl/flag-badges";
import { PuntAiLink } from "@/components/punt-ai";
import { puntAiMatchOf } from "@/components/match/analytics-drawer";
import { TeamLogo } from "@/components/team-logo";
import { useNow } from "@/hooks/use-now";
import { formatShortDay, formatTime } from "@/lib/format";
import { mainPick, useMyPicks } from "@/lib/match/my-picks";
import type { FixtureRow } from "@/lib/pick-data";
import { selectionLabel } from "@/lib/pick-labels";
import { countdownTo, formatSpan } from "@/lib/picks";

const NOT_PLAYED = ["postponed", "cancelled", "abandoned"];

/** The top of the match room: a countdown before kick-off, the score while it is on, the result after. */
export function MatchScoreboard({
  fixture,
  onFacts,
}: {
  fixture: FixtureRow;
  onFacts: () => void;
}) {
  const { t } = useTranslation("match");
  const { t: tm } = useTranslation("matchcard");
  const now = useNow();
  const live = useLiveDisplay(fixture.id, fixture.status, fixture.kickoff_at);
  const stateText = useStateText();
  const pick = mainPick(useMyPicks()[fixture.id]);
  const left = now ? countdownTo(fixture.kickoff_at, now) : null;
  const notPlayed = NOT_PLAYED.includes(fixture.status);
  const score =
    live?.kind === "score"
      ? { home: live.row.home_score, away: live.row.away_score }
      : fixture.status === "finished" && fixture.home_score !== null && fixture.away_score !== null
        ? { home: Number(fixture.home_score), away: Number(fixture.away_score) }
        : null;
  const inPlay = live?.kind === "score";

  return (
    <header className="stage relative isolate overflow-hidden rounded-[1.75rem] p-5 sm:p-8">
      <PitchLines />
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/discover"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-pitch-muted hover:text-white"
        >
          <ArrowLeft className="size-4" aria-hidden /> {t("back")}
        </Link>
        {inPlay ? (
          <span className="inline-flex items-center gap-2 text-base font-bold text-volt tnum">
            <span className="puntr-blink size-2 rounded-full bg-volt" aria-hidden />
            {stateText(live.row.state, live.row.minute) ?? t("header.live")}
            <LiveScoreLabel className="font-medium text-pitch-muted" />
          </span>
        ) : (
          <span className="text-right text-sm text-pitch-muted tnum">
            {formatShortDay(fixture.kickoff_at)}, {formatTime(fixture.kickoff_at)}
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <CompetitionBadge name={fixture.competition} />
        <PslFlagBadges fixture={fixture} />
      </div>

      {/* One heading for the page; the two team names are parts of it. */}
      <h1 className="mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-lg leading-tight sm:text-2xl">
        <ScoreSide team={fixture.home} sport={fixture.sport} />
        <span className="text-center">
          {score ? (
            <span className="puntr-pop block whitespace-nowrap font-display text-5xl font-extrabold tnum sm:text-8xl">
              {score.home}
              <span className="mx-1 text-pitch-muted">-</span>
              {score.away}
            </span>
          ) : notPlayed ? (
            <span className="block text-base font-bold">{t(`header.${fixture.status}`)}</span>
          ) : left?.state === "open" ? (
            <span className="block text-sm font-normal text-pitch-muted">
              <span className="block font-display text-2xl font-extrabold text-white tnum sm:text-5xl">
                {formatSpan(left)}
              </span>
              {tm("drawer.toLock")}
            </span>
          ) : (
            <span className="block text-sm font-normal text-pitch-muted">{tm("versus")}</span>
          )}
          {fixture.status === "finished" && !inPlay && (
            <span className="mt-2 block text-sm font-normal text-pitch-muted">
              {t("header.finished")}
            </span>
          )}
        </span>
        <ScoreSide team={fixture.away} sport={fixture.sport} />
      </h1>

      <NotPlayedNote reason={fixture.status_reason} sources={fixture.status_sources} />
      {pick && (
        <div className="mx-auto mt-6 max-w-xl">
          <PickLine
            pick={pick}
            label={
              pick.market === "BTTS"
                ? t(`picker.btts.${pick.selection}`)
                : selectionLabel(t, { ...pick, line: null }, fixture)
            }
            score={score}
            live={inPlay}
            notPlayed={notPlayed}
          />
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={onFacts}
          aria-haspopup="dialog"
          className="inline-flex h-11 items-center rounded-full bg-pitch-raised px-5 text-sm font-bold ring-1 ring-pitch-line hover:ring-volt"
        >
          {tm("card.facts")}
        </button>
        {fixture.sport === "soccer" && (
          <PuntAiLink
            match={puntAiMatchOf(fixture)}
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-pitch-raised px-5 text-sm font-bold ring-1 ring-pitch-line hover:ring-volt"
          />
        )}
      </div>
    </header>
  );
}

function ScoreSide({ team, sport }: { team: string; sport: string }) {
  return (
    <span className="puntr-rise flex min-w-0 flex-col items-center gap-3 text-center">
      <TeamLogo team={team} sport={sport} size="lg" className="size-16 p-1.5 sm:size-28 sm:p-3" />
      <span className="break-words">{team}</span>
    </span>
  );
}
