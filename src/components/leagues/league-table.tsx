import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { UserAvatar } from "@/components/user-avatar";
import { trackEvent } from "@/lib/analytics";
import { useLiveScore } from "@/lib/live-scores/client";
import { endingsFor, whatIf, type LeagueCall } from "@/lib/league-what-if";
import { fetchWhatIfMatches, type WhatIfMatch } from "@/lib/league-what-if-data";
import { MIN_PICKS_TO_RANK, type LeagueRow, type LeagueSummary } from "@/lib/leagues-data";
import type { Score, ScoreBreakdown } from "@/lib/score-mode";
import { cn } from "@/lib/utils";

const NO_CALLS: LeagueCall[] = [];

/**
 * The league table with "What if". Once a match in the league has kicked off, members' calls are visible, so the table
 * can show how it would look for each ending. Before that only the viewer's own call moves, and the panel says so.
 */
export function LeagueTable({
  league,
  rows,
  breakdown,
  userId,
  tag,
}: {
  league: LeagueSummary;
  rows: LeagueRow[];
  breakdown: Record<string, ScoreBreakdown>;
  userId: string | undefined;
  tag: (id: string) => ReactNode;
}) {
  const { t } = useTranslation("leagues");
  const [matches, setMatches] = useState<WhatIfMatch[]>([]);
  const [end, setEnd] = useState<Score | null>(null);
  const match = matches[0];
  const live = useLiveScore(match?.id);
  const score = useMemo(
    () => (live && match?.started ? { home: live.home_score, away: live.away_score } : null),
    [live, match?.started],
  );
  const isScore = league.scoring_mode === "score";

  useEffect(() => {
    if (!userId) return;
    let on = true;
    fetchWhatIfMatches(league, userId)
      .then((m) => on && setMatches(m))
      .catch((e: unknown) => console.warn("what if unavailable", e));
    return () => {
      on = false;
    };
  }, [league, userId]);

  const calls = match?.calls ?? NO_CALLS;
  const endings = useMemo(
    () =>
      match
        ? endingsFor(
            score,
            calls.flatMap((c) => (c.score ? [c.score] : [])),
          )
        : [],
    [match, score, calls],
  );
  const table = whatIf(rows, calls, league.scoring_mode, end);
  const building = rows.filter((r) => !r.ranked);
  const same = (a: Score | null, b: Score) => a?.home === b.home && a.away === b.away;

  return (
    <div className="space-y-4">
      {match && table.length > 1 && (
        <section className="rounded-[1.375rem] bg-sun p-5 text-sun-ink" aria-labelledby="what-if">
          <h2 id="what-if" className="text-lg font-extrabold leading-tight">
            {t("whatIf.title", { home: match.home, away: match.away })}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby="what-if">
            {endings.map((s) => {
              const on = same(end, s);
              return (
                <button
                  key={`${s.home}-${s.away}`}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setEnd(on ? null : s);
                    trackEvent("league_what_if", { scoring_mode: league.scoring_mode });
                  }}
                  className={cn(
                    "h-13 min-w-16 rounded-2xl px-4 font-display text-lg font-extrabold tnum transition-colors",
                    on ? "bg-pitch text-white" : "bg-white/70 text-[#0d0d0d] hover:bg-white",
                  )}
                >
                  {s.home}-{s.away}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm leading-snug">
            {t(match.started ? "whatIf.live" : "whatIf.own")}
          </p>
        </section>
      )}

      {table.length > 0 && (
        <MotionConfig reducedMotion="user">
          <ol className="space-y-1.5 rounded-[1.375rem] bg-card p-3" aria-live="polite">
            {table.map((r) => {
              const me = r.user_id === userId;
              const moved = r.was - r.rank;
              const own = calls.find((c) => c.userId === r.user_id);
              return (
                <motion.li
                  key={r.user_id}
                  layout
                  transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  className={cn(
                    "grid min-h-16 grid-cols-[1.75rem_auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-3 py-2",
                    me && "bg-primary text-primary-foreground",
                  )}
                >
                  <span className="text-center font-display text-lg font-extrabold tnum">
                    {r.rank}
                  </span>
                  <UserAvatar
                    username={r.username}
                    url={r.avatar_url}
                    className="size-10 text-sm text-foreground"
                  />
                  <span className="min-w-0">
                    <Link
                      to="/u/$username"
                      params={{ username: r.username }}
                      className="block truncate text-base font-bold hover:underline"
                    >
                      {me ? t("whatIf.you") : r.username}
                    </Link>
                    <span className="flex flex-wrap items-center gap-x-2 text-[13px] opacity-75 tnum">
                      {own?.score && match?.started
                        ? t("whatIf.said", { home: own.score.home, away: own.score.away })
                        : isScore
                          ? t("whatIf.exact", { count: breakdown[r.user_id]?.exact ?? 0 })
                          : t("whatIf.right", { right: r.correct, total: r.picks_settled })}
                      {tag(r.user_id)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 text-right">
                    {end && moved !== 0 && (
                      <span
                        className={cn("flex items-center text-sm font-bold", !me && "text-primary")}
                      >
                        {moved > 0 ? (
                          <ArrowUp className="size-4" aria-hidden />
                        ) : (
                          <ArrowDown className="size-4 text-muted-foreground" aria-hidden />
                        )}
                        <span className="sr-only">
                          {t(moved > 0 ? "move.up" : "move.down", { count: Math.abs(moved) })}
                        </span>
                      </span>
                    )}
                    {r.gained > 0 && (
                      <span className="text-sm font-bold tnum opacity-80">+{r.gained}</span>
                    )}
                    <span className="min-w-9 font-display text-2xl font-extrabold tnum">
                      {r.points + r.gained}
                    </span>
                  </span>
                </motion.li>
              );
            })}
          </ol>
        </MotionConfig>
      )}

      {building.length > 0 && (
        <section className="rounded-[1.375rem] bg-card p-5" aria-labelledby="building">
          <h2 id="building" className="text-lg font-extrabold">
            {t("whatIf.building")}
          </h2>
          <ul className="mt-2 divide-y divide-border">
            {building.map((r) => (
              <li key={r.user_id} className="flex min-h-14 items-center gap-3 py-2">
                <UserAvatar username={r.username} url={r.avatar_url} className="size-9 text-sm" />
                <Link
                  to="/u/$username"
                  params={{ username: r.username }}
                  className="min-w-0 flex-1 truncate text-base font-semibold hover:underline"
                >
                  {r.username} {tag(r.user_id)}
                </Link>
                <span className="shrink-0 text-sm text-muted-foreground tnum">
                  {t(isScore ? "table.buildingScores" : "table.building", {
                    count: r.picks_settled,
                    min: MIN_PICKS_TO_RANK,
                  })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
