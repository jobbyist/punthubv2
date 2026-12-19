import { ChevronLeft, ChevronRight, Lock, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { formatDayMonth, formatShortDay, formatTime } from "@/lib/format";
import { leagueErrorKey } from "@/lib/leagues-data";
import {
  clampGoals,
  clearScorePick,
  fetchMemberScores,
  fetchScoreFixtures,
  groupByDay,
  isLocked,
  saveScorePick,
  shiftWeek,
  type MemberScore,
  type Score,
  type ScoreFixture,
} from "@/lib/score-mode";
import { cn } from "@/lib/utils";

type SaveState = "idle" | "saving" | "saved";

/** Two steppers (0 to 9) for one team's goals. */
export function GoalStepper({
  team,
  value,
  disabled,
  onChange,
}: {
  team: string;
  value: number | null;
  disabled: boolean;
  onChange: (n: number) => void;
}) {
  const { t } = useTranslation("leagues");
  const shown = value ?? 0;
  return (
    <div className="flex items-center gap-1" role="group" aria-label={t("scores.home", { team })}>
      <button
        type="button"
        className="grid size-8 place-items-center border border-border text-muted-foreground hover:text-foreground disabled:opacity-40"
        aria-label={t("scores.decrease", { team })}
        disabled={disabled || shown <= 0}
        onClick={() => onChange(clampGoals(shown - 1))}
      >
        <Minus className="size-3.5" aria-hidden />
      </button>
      <span
        className={cn(
          "w-7 text-center font-display text-xl font-extrabold tnum",
          value === null && "text-muted-foreground",
        )}
        aria-live="polite"
      >
        {value === null ? "–" : value}
      </span>
      <button
        type="button"
        className="grid size-8 place-items-center border border-border text-muted-foreground hover:text-foreground disabled:opacity-40"
        aria-label={t("scores.increase", { team })}
        disabled={disabled || shown >= 9}
        onClick={() => onChange(clampGoals(value === null ? 0 : shown + 1))}
      >
        <Plus className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/**
 * The Scores tab of a Simple score league: the week's matches in the league's competitions, grouped by day. Each card
 * saves as you tap and locks at kick-off; after kick-off it shows every member's score. Guesses are league-only.
 */
export function ScorePicks({
  leagueId,
  initialWeek,
  onSaved,
}: {
  leagueId: string;
  initialWeek: string;
  onSaved?: () => void;
}) {
  const { t } = useTranslation("leagues");
  const [week, setWeek] = useState(initialWeek);
  const [rows, setRows] = useState<ScoreFixture[] | null>(null);
  const [others, setOthers] = useState<MemberScore[]>([]);
  const [draft, setDraft] = useState<Record<string, Score>>({});
  const [state, setState] = useState<Record<string, SaveState>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const load = useCallback(() => {
    setRows(null);
    Promise.all([fetchScoreFixtures(leagueId, week), fetchMemberScores(leagueId, week)])
      .then(([f, o]) => {
        setRows(f);
        setOthers(o);
        setDraft({});
        trackEvent("league_scores_viewed", { league_id: leagueId, week });
      })
      .catch((e: unknown) => {
        console.error("score fixtures failed", e);
        setRows([]);
      });
  }, [leagueId, week]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const id of Object.keys(pending)) clearTimeout(pending[id]);
    };
  }, []);

  function save(f: ScoreFixture, next: Score) {
    setDraft((d) => ({ ...d, [f.fixture_id]: next }));
    setState((s) => ({ ...s, [f.fixture_id]: "saving" }));
    clearTimeout(timers.current[f.fixture_id]);
    timers.current[f.fixture_id] = setTimeout(() => {
      const hadScore = f.my_home !== null;
      saveScorePick(f.fixture_id, next)
        .then((edited) => {
          setState((s) => ({ ...s, [f.fixture_id]: "saved" }));
          setRows((r) =>
            (r ?? []).map((x) =>
              x.fixture_id === f.fixture_id ? { ...x, my_home: next.home, my_away: next.away } : x,
            ),
          );
          trackEvent("score_pick_saved", {
            fixture_id: f.fixture_id,
            edited: edited || hadScore,
            surface: "league",
          });
          onSaved?.();
        })
        .catch((err: unknown) => {
          setState((s) => ({ ...s, [f.fixture_id]: "idle" }));
          toast.error(t(`errors.${leagueErrorKey(err instanceof Error ? err.message : "")}`));
          load();
        });
    }, 450);
  }

  async function clear(f: ScoreFixture) {
    clearTimeout(timers.current[f.fixture_id]);
    try {
      await clearScorePick(f.fixture_id);
      setDraft((d) => {
        const { [f.fixture_id]: _gone, ...rest } = d;
        return rest;
      });
      setState((s) => ({ ...s, [f.fixture_id]: "idle" }));
      setRows((r) =>
        (r ?? []).map((x) =>
          x.fixture_id === f.fixture_id ? { ...x, my_home: null, my_away: null } : x,
        ),
      );
      trackEvent("score_pick_cleared", { fixture_id: f.fixture_id, surface: "league" });
    } catch (err) {
      toast.error(t(`errors.${leagueErrorKey(err instanceof Error ? err.message : "")}`));
    }
  }

  const weekLabel = t("scores.weekOf", { date: formatDayMonth(`${week}T12:00:00+02:00`) });

  return (
    <section aria-labelledby="scores-title">
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => setWeek((w) => shiftWeek(w, -1))}>
          <ChevronLeft className="size-4" aria-hidden />
          <span className="sr-only sm:not-sr-only">{t("scores.prev")}</span>
        </Button>
        <h2 id="scores-title" className="text-base tnum">
          {weekLabel}
        </h2>
        <Button variant="ghost" size="sm" onClick={() => setWeek((w) => shiftWeek(w, 1))}>
          <span className="sr-only sm:not-sr-only">{t("scores.next")}</span>
          <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">{t("scores.leagueOnly")}</p>

      {rows === null ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
      ) : rows.length === 0 ? (
        <p className="card-surface p-5 text-sm text-muted-foreground">{t("scores.empty")}</p>
      ) : (
        <div className="grid gap-5">
          {groupByDay(rows).map(([day, list]) => (
            <div key={day}>
              <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                {formatShortDay(list[0]!.kickoff_at)}
              </h3>
              <ul className="grid gap-2">
                {list.map((f) => {
                  const locked = isLocked(f);
                  const d = draft[f.fixture_id];
                  const home = d ? d.home : f.my_home;
                  const away = d ? d.away : f.my_away;
                  const fixtureOthers = others.filter((o) => o.fixture_id === f.fixture_id);
                  return (
                    <li key={f.fixture_id} className="card-surface p-3 sm:p-4">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                          {f.competition} · {formatTime(f.kickoff_at)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {locked ? (
                            <>
                              <Lock className="size-3" aria-hidden /> {t("scores.locked")}
                            </>
                          ) : state[f.fixture_id] === "saved" ? (
                            t("scores.saved")
                          ) : (
                            t("scores.locks")
                          )}
                        </span>
                      </div>
                      <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2">
                        <span className="truncate text-sm font-semibold">{f.home}</span>
                        <GoalStepper
                          team={f.home}
                          value={home}
                          disabled={locked}
                          onChange={(n) => save(f, { home: n, away: away ?? 0 })}
                        />
                        <span className="truncate text-sm font-semibold">{f.away}</span>
                        <GoalStepper
                          team={f.away}
                          value={away}
                          disabled={locked}
                          onChange={(n) => save(f, { home: home ?? 0, away: n })}
                        />
                      </div>
                      {!locked && home !== null && (
                        <button
                          type="button"
                          className="mt-2 text-xs text-muted-foreground underline hover:text-foreground"
                          onClick={() => void clear(f)}
                        >
                          {t("scores.clear")}
                        </button>
                      )}
                      {locked && (
                        <div className="mt-3 border-t border-border pt-3 text-sm">
                          <p className="flex flex-wrap justify-between gap-2">
                            {f.status === "finished" &&
                            f.home_score !== null &&
                            f.away_score !== null ? (
                              <span className="font-semibold tnum">
                                {t("scores.final", { home: f.home_score, away: f.away_score })}
                              </span>
                            ) : (
                              <span />
                            )}
                            <span className="text-muted-foreground tnum">
                              {f.my_home === null
                                ? t("scores.missed")
                                : !f.counted
                                  ? t("scores.notCounted")
                                  : f.my_points !== null
                                    ? t("scores.points", { count: f.my_points })
                                    : `${f.my_home}-${f.my_away}`}
                            </span>
                          </p>
                          <details className="mt-2">
                            <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">
                              {t("scores.others")}
                            </summary>
                            {fixtureOthers.length === 0 ? (
                              <p className="mt-2 text-xs text-muted-foreground">
                                {t("scores.noOthers")}
                              </p>
                            ) : (
                              <ul className="mt-2 grid gap-1 text-xs">
                                {fixtureOthers.map((o) => (
                                  <li key={o.user_id} className="flex justify-between gap-2 tnum">
                                    <span>@{o.username}</span>
                                    <span>
                                      {o.home_goals}-{o.away_goals}
                                      {o.points !== null
                                        ? ` · ${t("scores.points", { count: o.points })}`
                                        : ""}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </details>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">{t("scores.rules")}</p>
    </section>
  );
}
