import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { GoalStepper } from "@/components/leagues/score-picks";
import { TeamLogo } from "@/components/team-logo";
import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import { leagueErrorKey } from "@/lib/leagues-data";
import {
  fetchScoreContext,
  fetchScoresDue,
  isLocked,
  saveScorePick,
  type Score,
  type ScoreContext,
} from "@/lib/score-mode";

/**
 * PSL Mini-League scoreboard. Shown only when the member belongs to a Simple score league covering this match.
 * Saves as the member taps until kick-off and never touches public picks.
 */
export function MatchScoreBox({
  fixture,
}: {
  fixture: { id: string; home: string; away: string; kickoff_at: string; status: string };
}) {
  const { t } = useTranslation("leagues");
  const { user } = useSession();
  const [ctx, setCtx] = useState<ScoreContext[] | null>(null);
  const [score, setScore] = useState<Score | null>(null);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!user) return;
    let live = true;
    fetchScoreContext(fixture.id)
      .then((rows) => {
        if (!live) return;
        setCtx(rows);
        const mine = rows.find((r) => r.my_home !== null && r.my_away !== null);
        setScore(mine ? { home: mine.my_home!, away: mine.my_away! } : null);
      })
      .catch(() => live && setCtx([]));
    return () => {
      live = false;
      clearTimeout(timer.current);
    };
  }, [fixture.id, user]);

  if (!user || !ctx || ctx.length === 0) return null;
  const locked = isLocked(fixture);

  function change(next: Score) {
    const had = score !== null;
    setScore(next);
    setSaved(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      saveScorePick(fixture.id, next)
        .then((edited) => {
          setSaved(true);
          trackEvent("score_pick_saved", {
            fixture_id: fixture.id,
            league_count: ctx?.length ?? 0,
            edited: edited || had,
            surface: "match",
          });
        })
        .catch((err: unknown) =>
          toast.error(t(`errors.${leagueErrorKey(err instanceof Error ? err.message : "")}`)),
        );
    }, 450);
  }

  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card p-4 shadow-sm sm:p-5"
      aria-labelledby="psl-scoreboard-title"
    >
      <div className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-primary/10 blur-2xl" />
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
            PSL MINI-LEAGUE SCOREBOARD
          </p>
          <h2 id="psl-scoreboard-title" className="mt-1 font-display text-xl font-black sm:text-2xl">
            PSL Score Predictors
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {ctx.length === 1 ? ctx[0]!.league_name : `${ctx.length} mini-leagues`} · Your score prediction for this fixture
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-primary/25 bg-background/80 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-primary">
          {locked ? t("scores.locked") : saved ? t("scores.saved") : t("scores.locks")}
        </span>
      </div>
      <div className="relative mt-4 grid gap-2 rounded-xl border border-border/70 bg-background/75 p-3 sm:p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <TeamLogo team={fixture.home} sport="soccer" size="md" />
            <span className="truncate text-sm font-bold">{fixture.home}</span>
          </div>
          <GoalStepper
            team={fixture.home}
            value={score?.home ?? null}
            disabled={locked}
            onChange={(n) => change({ home: n, away: score?.away ?? 0 })}
          />
          <div className="flex min-w-0 items-center gap-2.5">
            <TeamLogo team={fixture.away} sport="soccer" size="md" />
            <span className="truncate text-sm font-bold">{fixture.away}</span>
          </div>
          <GoalStepper
            team={fixture.away}
            value={score?.away ?? null}
            disabled={locked}
            onChange={(n) => change({ home: score?.home ?? 0, away: n })}
          />
        </div>
      </div>
      <div className="relative mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground">{t("scores.leagueOnly")}</p>
        <Link
          to="/leagues/$leagueId"
          params={{ leagueId: ctx[0]!.league_id }}
          className="inline-flex min-h-9 items-center rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90"
        >
          Open mini-league scoreboard <span aria-hidden="true" className="ml-1">→</span>
        </Link>
      </div>
    </section>
  );
}

/** Home reminder: "4 scores to fill in for As Majita" when matches in the next 48 hours have no score yet. */
export function ScoresDueNote({ className }: { className?: string }) {
  const { t } = useTranslation("leagues");
  const { user } = useSession();
  const [due, setDue] = useState<{
    league_id: string;
    league_name: string;
    missing: number;
  } | null>(null);

  useEffect(() => {
    if (!user) {
      setDue(null);
      return;
    }
    let live = true;
    fetchScoresDue()
      .then((rows) => live && setDue(rows.find((r) => r.missing > 0) ?? null))
      .catch(() => live && setDue(null));
    return () => {
      live = false;
    };
  }, [user]);

  if (!due) return null;
  return (
    <Link
      to="/leagues/$leagueId"
      params={{ leagueId: due.league_id }}
      onClick={() => trackEvent("home_snapshot_clicked", { destination: "scores_due" })}
      className={`flex flex-wrap items-center justify-between gap-2 border border-primary/40 bg-primary-soft px-4 py-3 text-sm hover:border-primary ${className ?? ""}`}
    >
      <span className="min-w-0 font-semibold wrap-anywhere">
        {t("scores.due", { count: due.missing, league: due.league_name })}
      </span>
      <span className="text-xs font-semibold text-primary">{t("scores.dueCta")}</span>
    </Link>
  );
}
