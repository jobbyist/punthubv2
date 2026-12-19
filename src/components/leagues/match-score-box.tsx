import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { GoalStepper } from "@/components/leagues/score-picks";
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
 * "Your league score" under the pick form, shown only when the member is in a Simple score league that covers this
 * match. Saves as you tap until kick-off. League-only: it never touches the member's public picks.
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
    <section className="card-surface p-4" aria-labelledby="match-score-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="match-score-title" className="text-base">
          {t("scores.matchBox")}
        </h2>
        <span className="text-xs text-muted-foreground">
          {locked ? t("scores.locked") : saved ? t("scores.saved") : t("scores.locks")}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {t("scores.matchBoxBody", { leagues: ctx.map((c) => c.league_name).join(", ") })}
      </p>
      <div className="mt-3 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2">
        <span className="truncate text-sm font-semibold">{fixture.home}</span>
        <GoalStepper
          team={fixture.home}
          value={score?.home ?? null}
          disabled={locked}
          onChange={(n) => change({ home: n, away: score?.away ?? 0 })}
        />
        <span className="truncate text-sm font-semibold">{fixture.away}</span>
        <GoalStepper
          team={fixture.away}
          value={score?.away ?? null}
          disabled={locked}
          onChange={(n) => change({ home: score?.home ?? 0, away: n })}
        />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{t("scores.leagueOnly")}</p>
      <Link
        to="/leagues/$leagueId"
        params={{ leagueId: ctx[0]!.league_id }}
        className="mt-2 inline-block text-xs font-semibold text-primary hover:underline"
      >
        {t("scores.matchBoxCta")}
      </Link>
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
