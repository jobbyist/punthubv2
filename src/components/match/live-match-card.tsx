import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { LiveScoreLabel, useLiveDisplay, useStateText } from "@/components/live-score";
import { AnalyticsDrawer, type DrawerFixture } from "@/components/match/analytics-drawer";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { KickoffPill } from "@/components/match/kickoff-pill";
import { BookmakerPanel } from "@/components/odds/bookmaker-panel";
import { OddsSourceTag } from "@/components/odds/odds-source";
import { useSession } from "@/components/session";
import { TeamLogo } from "@/components/team-logo";
import { useNow } from "@/hooks/use-now";
import { trackEvent } from "@/lib/analytics";
import { odds as formatOdds } from "@/lib/format";
import { perMatch, type FinishedRow, type TeamForm } from "@/lib/match/form";
import { mainPick, standing, useMyPicks, type MyPick } from "@/lib/match/my-picks";
import { priceOf, sourceOf } from "@/lib/odds/prices";
import { useBoard } from "@/lib/odds/use-board";
import { selectionLabel } from "@/lib/pick-labels";
import {
  draftFor,
  OUTCOMES,
  pendingPicks,
  rememberPendingPicks,
  toggleDraft,
  type Outcome,
} from "@/lib/quick-picks";
import { cn } from "@/lib/utils";

/** The one-line read under the matchup, only from recorded results and only with enough of them. */
export function useInsight(
  home: string,
  away: string,
  forms: Record<string, TeamForm>,
): string | null {
  const { t } = useTranslation("matchcard");
  const h = forms[home];
  const a = forms[away];
  const hgf = h ? perMatch(h.scored, h.played) : null;
  const aga = a ? perMatch(a.conceded, a.played) : null;
  if (hgf && aga) return t("insight.pair", { home, away, hgf, aga });
  const hga = h ? perMatch(h.conceded, h.played) : null;
  if (hgf && hga) return t("insight.home", { team: home, gf: hgf, ga: hga });
  return null;
}

type CardFixture = DrawerFixture & {
  home_score?: number | null;
  away_score?: number | null;
  status_reason?: string | null;
};

const NOT_PLAYED = new Set(["postponed", "cancelled", "abandoned"]);

/**
 * A match as a card, in whichever state it is in: odds to tap before kick-off, the score and how the member's pick
 * stands while it is live, what came of the pick afterwards, and a plain note when it was not played.
 */
export function LiveMatchCard({
  fixture,
  forms,
  rows,
  locked = false,
  bookmakers = true,
  children,
}: {
  fixture: CardFixture;
  forms: Record<string, TeamForm>;
  rows: FinishedRow[];
  sportLabel?: string;
  locked?: boolean;
  /** The labelled bookmaker ad under an upcoming football match. Off on a member's very first welcome. */
  bookmakers?: boolean;
  children?: ReactNode;
}) {
  const { t } = useTranslation("matchcard");
  const { t: tm } = useTranslation("match");
  const navigate = useNavigate();
  const { user, profile } = useSession();
  const now = useNow();
  const mine = useMyPicks()[fixture.id];
  const pick = mainPick(mine);
  const live = useLiveDisplay(fixture.id, fixture.status, fixture.kickoff_at);
  const stateText = useStateText();
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState<Outcome | null>(null);

  const started = now ? Date.parse(fixture.kickoff_at) <= now.getTime() : false;
  const pickable =
    !locked && fixture.sport === "soccer" && fixture.status === "scheduled" && !started;
  const board = useBoard(pickable ? fixture.id : null);
  const teams = { home: fixture.home, away: fixture.away };
  const label = (p: { market: string; selection: string }) =>
    p.market === "BTTS"
      ? tm(`picker.btts.${p.selection}`)
      : selectionLabel(tm, { ...p, line: null }, teams);

  const score =
    live?.kind === "score"
      ? { home: live.row.home_score, away: live.row.away_score }
      : fixture.status === "finished" &&
          typeof fixture.home_score === "number" &&
          typeof fixture.away_score === "number"
        ? { home: fixture.home_score, away: fixture.away_score }
        : null;
  const inPlay = fixture.status === "live" || live?.kind === "score";

  const tap = (outcome: Outcome) => {
    trackEvent("match_card_pick_tapped", { authenticated: Boolean(profile) });
    if (user && profile) {
      setStart(outcome);
      setOpen(true);
      return;
    }
    const others = pendingPicks().filter((d) => d.fixtureId !== fixture.id);
    rememberPendingPicks(toggleDraft(others, draftFor(fixture, outcome)));
    void navigate({ to: "/join", search: { mode: "create" } });
  };

  const room = (
    <Link
      to="/match/$fixtureId"
      params={{ fixtureId: fixture.id }}
      className="group inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
    >
      {t("actions.matchRoom")}
      <ArrowRight
        className="size-4 transition-transform group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  );

  return (
    <>
      <article
        aria-label={`${fixture.home} v ${fixture.away}`}
        className={cn(
          "flex h-full min-w-0 flex-col rounded-[1.375rem] p-4 sm:p-5",
          inPlay ? "stage" : "bg-card",
        )}
      >
        <header className="flex min-h-9 items-center justify-between gap-3">
          <CompetitionBadge name={fixture.competition} />
          {live?.kind === "score" ? (
            <span className="inline-flex shrink-0 flex-wrap items-center justify-end gap-x-1.5 text-sm font-bold text-volt tnum">
              <span className="puntr-blink size-2 rounded-full bg-volt" aria-hidden />
              {stateText(live.row.state, live.row.minute) ?? t("live")}
              <LiveScoreLabel className="font-medium text-pitch-muted" />
            </span>
          ) : NOT_PLAYED.has(fixture.status) ? (
            <span className="shrink-0 rounded-full bg-muted px-3 py-1.5 text-[13px] font-semibold">
              {tm(`header.${fixture.status}`)}
            </span>
          ) : (
            <KickoffPill
              kickoff={fixture.kickoff_at}
              status={fixture.status}
              fixtureId={fixture.id}
              home={fixture.home}
              away={fixture.away}
            />
          )}
        </header>

        <div className="my-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <Side team={fixture.home} sport={fixture.sport} />
          {score ? (
            <p
              className="whitespace-nowrap font-display text-4xl font-extrabold tnum sm:text-5xl"
              aria-label={`${score.home} ${score.away}`}
            >
              {score.home}
              <span className="mx-1.5 text-muted-foreground">-</span>
              {score.away}
            </p>
          ) : (
            <span className="text-sm text-muted-foreground">{t("versus")}</span>
          )}
          <Side team={fixture.away} sport={fixture.sport} />
        </div>

        {children}

        {pick ? (
          <PickLine
            pick={pick}
            label={label(pick)}
            score={score}
            live={inPlay}
            notPlayed={NOT_PLAYED.has(fixture.status)}
          />
        ) : (
          pickable && (
            <div
              role="group"
              aria-label={t("card.who", { home: fixture.home, away: fixture.away })}
              className="grid grid-cols-3 gap-2"
            >
              {OUTCOMES.map((o) => {
                const price = priceOf(board, "1X2", o);
                return (
                  <button
                    key={o}
                    type="button"
                    disabled={board === null}
                    onClick={() => tap(o)}
                    className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl bg-muted px-1.5 py-2 text-center transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-60"
                  >
                    <span className="line-clamp-2 text-[13px] font-semibold leading-tight">
                      {label({ market: "1X2", selection: o })}
                    </span>
                    {board === undefined ? (
                      <span className="h-5 w-10 animate-pulse rounded bg-border" aria-hidden />
                    ) : (
                      <span className="font-display text-lg font-extrabold leading-none tnum">
                        {price === null ? "–" : formatOdds(price)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )
        )}

        {!locked && (
          <footer className="mt-auto flex flex-wrap items-center justify-between gap-x-3 pt-3">
            {pickable ? (
              <>
                {board ? <OddsSourceTag source={sourceOf(board, "1X2")} /> : <span />}
                <button
                  type="button"
                  onClick={() => {
                    setStart(null);
                    setOpen(true);
                  }}
                  aria-haspopup="dialog"
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
                >
                  {t("card.more")} <ArrowRight className="size-4" aria-hidden />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  aria-haspopup="dialog"
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-muted-foreground hover:text-foreground"
                >
                  {t("card.facts")}
                </button>
                {room}
              </>
            )}
          </footer>
        )}
        {bookmakers && pickable && (
          <BookmakerPanel
            fixtureId={fixture.id}
            home={fixture.home}
            away={fixture.away}
            labels={Boolean(pick)}
            className="mt-3"
          />
        )}
      </article>
      {!locked && (
        <AnalyticsDrawer
          fixture={fixture}
          open={open}
          onOpenChange={setOpen}
          forms={forms}
          rows={rows}
          start={start}
        />
      )}
    </>
  );
}

function Side({ team, sport }: { team: string; sport: string }) {
  return (
    <span className="flex min-w-0 flex-col items-center gap-2 text-center">
      <TeamLogo team={team} sport={sport} size="lg" className="size-14 p-1" />
      <span className="line-clamp-2 text-[15px] font-bold leading-tight">{team}</span>
    </span>
  );
}

/** The member's own pick in one line: waiting, winning, losing, right, wrong or void. Mint always means "you". */
export function PickLine({
  pick,
  label,
  score,
  live,
  notPlayed,
}: {
  pick: MyPick;
  label: string;
  score: { home: number; away: number } | null;
  live: boolean;
  notPlayed: boolean;
}) {
  const { t } = useTranslation("matchcard");
  const odds = formatOdds(pick.odds);
  const now = live && score ? standing(pick, score.home, score.away) : null;
  const state =
    notPlayed || pick.result === "void"
      ? "void"
      : pick.result
        ? pick.result
        : now === null
          ? "in"
          : now
            ? "winning"
            : "behind";
  const good = state === "won" || state === "winning";
  return (
    <p
      className={cn(
        "flex items-center gap-3 rounded-2xl px-4 py-3 text-[15px] leading-snug",
        live
          ? good
            ? "bg-volt text-volt-ink"
            : "bg-pitch-raised"
          : state === "lost" || state === "void"
            ? "bg-muted"
            : "bg-mint text-mint-ink",
      )}
    >
      {(good || state === "in") && (
        <Check className="size-5 shrink-0" strokeWidth={3} aria-hidden />
      )}
      <span className="min-w-0">
        <strong className="block font-bold">{t(`card.state.${state}`)}</strong>
        <span className="block text-sm opacity-80">
          {t(state === "void" ? "card.voidWhy" : "card.called", { pick: label, odds })}
        </span>
      </span>
    </p>
  );
}
