import { Link } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNow } from "@/hooks/use-now";
import { supabase } from "@/integrations/supabase/client";
import { useLiveScore, useLiveScores } from "@/lib/live-scores/client";
import {
  expectsLiveScore,
  liveScoreVisible,
  scoreText,
  type LiveScoreRow,
  type LiveState,
} from "@/lib/live-scores/core";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";

/** A coarse screen name (first path segment) for analytics: never a fixture id or a member's details. */
function screenName(): string {
  if (typeof location === "undefined") return "unknown";
  return location.pathname.split("/")[1] || "home";
}

/**
 * The one disclaimer. Every surface that shows a live score uses this tip, so the wording lives in one place
 * (common:liveScore.disclaimer). A button that opens a popover: works with a tap, the keyboard (Enter/Space, Esc to
 * close) and screen readers (named button, expanded state, the text is read when it opens).
 */
export function LiveScoreInfoTip({ className }: { className?: string }) {
  const { t } = useTranslation("common");
  return (
    <Popover
      onOpenChange={(open) => {
        if (open) trackEvent("live_score_info_opened", { screen: screenName() });
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t("liveScore.infoLabel")}
          className={cn(
            "inline-grid size-5 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
            className,
          )}
        >
          <Info className="size-3.5" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 text-xs leading-relaxed" role="note">
        {t("liveScore.disclaimer")}
      </PopoverContent>
    </Popover>
  );
}

/** "live, unofficial" plus the info tip. */
export function LiveScoreLabel({ className }: { className?: string }) {
  const { t } = useTranslation("common");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground",
        className,
      )}
    >
      {t("liveScore.label")}
      <LiveScoreInfoTip />
    </span>
  );
}

export type LiveDisplay = { kind: "score"; row: LiveScoreRow } | { kind: "none" } | null;

/**
 * What to show for a fixture: its live score, "no live score" (it should be in play but no feed has a fresh score),
 * or nothing (not in play, kill switch off, or the verified result is in). Never decides anything about a pick.
 */
export function useLiveDisplay(
  fixtureId: string | undefined,
  fixtureStatus: string | undefined,
  kickoffAt: string | undefined,
): LiveDisplay {
  const { enabled } = useLiveScores();
  const row = useLiveScore(fixtureId);
  const now = useNow();
  if (!fixtureId || enabled !== true || !now) return null;
  const status = fixtureStatus ?? "scheduled";
  if (liveScoreVisible(row, status, now)) return { kind: "score", row: row! };
  if (kickoffAt && expectsLiveScore({ kickoff_at: kickoffAt, status }, now))
    return { kind: "none" };
  return null;
}

export function useStateText() {
  const { t } = useTranslation("common");
  return (state: LiveState, minute: string | null): string | null =>
    state === "half_time"
      ? t("liveScore.halfTime")
      : state === "extra_time"
        ? minute
          ? `${t("liveScore.extraTime")} ${minute}`
          : t("liveScore.extraTime")
        : state === "penalties"
          ? t("liveScore.penalties")
          : state === "finished"
            ? t("liveScore.fullTime")
            : minute;
}

/** Score, minute and the label, as a pill (match header, drawer, fixture rows, cards). */
export function LiveScoreBadge({
  display,
  homeName,
  awayName,
  className,
}: {
  display: NonNullable<LiveDisplay>;
  homeName?: string;
  awayName?: string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const stateText = useStateText();
  if (display.kind === "none") {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground",
          className,
        )}
      >
        {t("liveScore.none")}
        <LiveScoreInfoTip />
      </span>
    );
  }
  const { row } = display;
  const text = stateText(row.state, row.minute);
  return (
    <span
      className={cn(
        "inline-flex min-w-0 flex-wrap items-center justify-end gap-x-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-primary",
        className,
      )}
    >
      <span
        className="font-display text-xs font-extrabold tnum"
        {...(homeName && awayName
          ? {
              "aria-label": t("liveScore.ariaScore", {
                home: homeName,
                homeScore: row.home_score,
                away: awayName,
                awayScore: row.away_score,
              }),
            }
          : {})}
      >
        {row.home_score}–{row.away_score}
      </span>
      {text && <span className="text-[10px] font-bold">{text}</span>}
      <LiveScoreLabel className="text-primary/80" />
    </span>
  );
}

/** A small line for a pick whose match is in play: "1-0 · 67' live, unofficial". Never says won or lost. */
export function LivePickLine({
  fixtureId,
  fixtureStatus,
  kickoffAt,
  className,
}: {
  fixtureId: string;
  fixtureStatus?: string;
  kickoffAt: string;
  className?: string;
}) {
  const display = useLiveDisplay(fixtureId, fixtureStatus, kickoffAt);
  const stateText = useStateText();
  if (display?.kind !== "score") return null;
  const { row } = display;
  const text = stateText(row.state, row.minute);
  return (
    <p
      className={cn(
        "mt-2 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground",
        className,
      )}
    >
      <span
        className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse"
        aria-hidden="true"
      />
      <span className="font-semibold text-foreground tnum">{scoreText(row)}</span>
      {text && <span>{text}</span>}
      <LiveScoreLabel />
    </p>
  );
}

interface StripFixture {
  id: string;
  home: string;
  away: string;
  competition: string;
  kickoff_at: string;
  status: string;
}

/** Fixtures in play right now, from the shared store plus one read of their names. Empty until a score is fresh. */
export function useLiveNowFixtures(): { fixture: StripFixture; row: LiveScoreRow }[] {
  const { rows, enabled } = useLiveScores();
  const now = useNow();
  const ids =
    enabled === true && now
      ? [...rows.values()]
          .filter((r) => liveScoreVisible(r, "scheduled", now))
          .map((r) => r.fixture_id)
          .sort()
      : [];
  const key = ids.join(",");
  const [fixtures, setFixtures] = useState<Record<string, StripFixture>>({});
  useEffect(() => {
    const missing = key ? key.split(",").filter((id) => !fixtures[id]) : [];
    if (missing.length === 0) return;
    let live = true;
    void supabase
      .from("fixtures")
      .select("id, home, away, competition, kickoff_at, status")
      .in("id", missing)
      .then(({ data }) => {
        if (!live || !data) return;
        setFixtures((prev) => ({
          ...prev,
          ...Object.fromEntries((data as StripFixture[]).map((f) => [f.id, f])),
        }));
      });
    return () => {
      live = false;
    };
  }, [key, fixtures]);
  return ids
    .map((id) => ({ fixture: fixtures[id], row: rows.get(id)! }))
    .filter(
      (x): x is { fixture: StripFixture; row: LiveScoreRow } =>
        !!x.fixture && x.fixture.status !== "finished",
    )
    .filter((x) => x.row.state !== "finished");
}

/** Home "Live now" strip: only fixtures in play. Renders nothing when none are. */
export function LiveNowStrip({ className }: { className?: string }) {
  const { t } = useTranslation("common");
  const stateText = useStateText();
  const items = useLiveNowFixtures();
  const shown = items.length > 0;
  const [viewed, setViewed] = useState(false);
  useEffect(() => {
    if (shown && !viewed) {
      setViewed(true);
      trackEvent("live_score_strip_viewed", { surface: "home_strip", count: items.length });
    }
  }, [shown, viewed, items.length]);
  if (items.length === 0) return null;
  return (
    <section
      aria-label={t("liveScore.strip.title")}
      className={cn(
        "card-surface relative overflow-hidden border-primary/30 p-4 shadow-[0_18px_45px_-32px_rgba(22,163,74,0.55)]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary/0 via-primary to-primary/0"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <span className="relative flex size-2" aria-hidden="true">
            <span className="absolute inline-flex size-full rounded-full bg-primary opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex size-2 rounded-full bg-primary" />
          </span>
          {t("liveScore.strip.title")}
          <span className="rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground tnum">
            {items.length}
          </span>
          <LiveScoreLabel />
        </h2>
        <Link
          to="/live-scores"
          className="text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={() =>
            trackEvent("live_score_strip_clicked", { surface: "home_strip", cta: "all" })
          }
        >
          {t("liveScore.strip.all")}
        </Link>
      </div>
      <ul className="-mx-1 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
        {items.map(({ fixture, row }) => (
          <li key={fixture.id} className="shrink-0 snap-start">
            <Link
              to="/match/$fixtureId"
              params={{ fixtureId: fixture.id }}
              className="block w-56 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={() =>
                trackEvent("live_score_strip_clicked", { surface: "home_strip", cta: "match" })
              }
            >
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">
                  {fixture.competition}
                </span>
                <span className="shrink-0 rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold text-primary tnum">
                  {stateText(row.state, row.minute) ?? t("liveScore.strip.title")}
                </span>
              </span>
              <span
                className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-0.5 text-sm font-semibold"
                aria-hidden="true"
              >
                <span className="truncate">{fixture.home}</span>
                <span className="text-right tnum text-primary">{row.home_score}</span>
                <span className="truncate">{fixture.away}</span>
                <span className="text-right tnum text-primary">{row.away_score}</span>
              </span>
              <span className="sr-only">
                {t("liveScore.ariaScore", {
                  home: fixture.home,
                  away: fixture.away,
                  homeScore: row.home_score,
                  awayScore: row.away_score,
                })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
