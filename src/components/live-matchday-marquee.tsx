/* eslint-disable prettier/prettier -- component uses compact JSX formatting for the marquee layout. */
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, BrainCircuit, Check, Clock3, MapPin, Swords } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { TeamLogo } from "@/components/team-logo";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { ChallengeDialog, type ChallengeFixture } from "@/components/duels/challenge-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { fetchUpcomingFixtures, type UpcomingFixture } from "@/lib/fixtures";
import {
  fetchFavourites,
  rankForMember,
  EMPTY_FAVOURITES,
  type Favourites,
} from "@/lib/preferences";
import { coverageKeyFor } from "@/lib/sports/coverage";
import { competitionMeta } from "@/lib/match/competition-meta";
import { fetchPicksForFixture, type PickRow } from "@/lib/pick-data";
import { priceOf, usePrices } from "@/lib/odds/prices";
import { useTeamForms } from "@/hooks/use-team-forms";
import { useInsight } from "@/components/match/live-match-card";
import { formatDate, formatTime } from "@/lib/format";
import { triggerSuccessFeedback } from "@/lib/interaction-feedback";
import { cn } from "@/lib/utils";

const LEAGUES = [
  { key: "all", label: "all" },
  { key: "psl", label: "psl" },
  { key: "epl", label: "epl" },
  { key: "ucl", label: "ucl" },
  { key: "laliga", label: "laliga" },
  { key: "bundesliga", label: "bundesliga" },
] as const;
type LeagueFilter = (typeof LEAGUES)[number]["key"];
type Outcome = "home" | "draw" | "away";

export function LiveMatchdayMarquee() {
  const { t } = useTranslation("home");
  const { t: tf } = useTranslation("fixtures");
  const { user, profile, emailConfirmed } = useSession();
  const reduceMotion = useReducedMotion();
  const [fixtures, setFixtures] = useState<UpcomingFixture[]>([]);
  const [favourites, setFavourites] = useState<Favourites>(EMPTY_FAVOURITES);
  const [filter, setFilter] = useState<LeagueFilter>("all");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [picks, setPicks] = useState<PickRow[]>([]);
  const [locked, setLocked] = useState<{ selection: string; created_at: string } | null>(null);
  const [submitting, setSubmitting] = useState<Outcome | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchUpcomingFixtures({ days: 7, limit: 100 }),
      user
        ? fetchFavourites(user.id).catch(() => EMPTY_FAVOURITES)
        : Promise.resolve(EMPTY_FAVOURITES),
    ])
      .then(([rows, favs]) => {
        if (!active) return;
        const covered = rows.filter((fixture) => {
          if (fixture.sport !== "soccer") return false;
          return (
            fixture.status === "scheduled" &&
            ["psl", "epl", "ucl", "laliga", "bundesliga"].includes(
              competitionMeta(fixture.competition).key ?? "",
            )
          );
        });
        setFixtures(covered);
        setFavourites(favs);
      })
      .catch((error: unknown) => {
        console.error("matchday marquee fixtures failed", error);
        if (active) setFailed(true);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [user?.id]);

  const ranked = useMemo(
    () => rankForMember(fixtures, favourites, (name) => coverageKeyFor(name)),
    [fixtures, favourites],
  );
  const visible = useMemo(
    () =>
      ranked.filter(
        ({ fixture }) => filter === "all" || competitionMeta(fixture.competition).key === filter,
      ),
    [ranked, filter],
  );
  const fixture = visible[0]?.fixture ?? null;
  const { forms } = useTeamForms([fixture?.home ?? "", fixture?.away ?? ""]);
  const formInsight = useInsight(fixture?.home ?? "", fixture?.away ?? "", forms);
  const { boards } = usePrices(fixture ? [fixture.id] : []);
  const board = fixture ? boards?.[fixture.id] : null;
  const homeOdds = priceOf(board, "1X2", "home") ?? undefined;
  const drawOdds = priceOf(board, "1X2", "draw") ?? undefined;
  const awayOdds = priceOf(board, "1X2", "away") ?? undefined;
  const hasCompleteOdds = [homeOdds, drawOdds, awayOdds].every(
    (price) => typeof price === "number" && price >= 1.01,
  );

  useEffect(() => {
    if (!fixture) {
      setPicks([]);
      setLocked(null);
      return;
    }
    let active = true;
    setLocked(null);
    Promise.all([
      fetchPicksForFixture(fixture.id).catch(() => []),
      user
        ? supabase
            .from("predictions")
            .select("selection, created_at")
            .eq("fixture_id", fixture.id)
            .eq("user_id", user.id)
            .eq("market", "1X2")
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]).then(([rows, own]) => {
      if (!active) return;
      setPicks(rows.filter((pick) => pick.market === "1X2"));
      if (own.data)
        setLocked({
          selection: String(own.data.selection),
          created_at: String(own.data.created_at),
        });
    });
    return () => {
      active = false;
    };
  }, [fixture?.id, user?.id]);

  const sentiment = useMemo(() => {
    const counts = { home: 0, draw: 0, away: 0 };
    for (const pick of picks) {
      if (pick.selection === "home" || pick.selection === "draw" || pick.selection === "away")
        counts[pick.selection] += 1;
    }
    const total = counts.home + counts.draw + counts.away;
    return {
      total,
      home: total ? Math.round((counts.home / total) * 100) : 0,
      draw: total ? Math.round((counts.draw / total) * 100) : 0,
      away: total
        ? 100 - Math.round((counts.home / total) * 100) - Math.round((counts.draw / total) * 100)
        : 0,
    };
  }, [picks]);

  async function lockPick(selection: Outcome) {
    if (
      !fixture ||
      !profile ||
      !user ||
      !emailConfirmed ||
      !hasCompleteOdds ||
      locked ||
      submitting
    )
      return;
    const price = selection === "home" ? homeOdds : selection === "draw" ? drawOdds : awayOdds;
    if (!price) return;
    setSubmitting(selection);
    const { error } = await supabase.rpc("create_prediction", {
      p_fixture_id: fixture.id,
      p_market: "1X2",
      p_selection: selection,
      p_line: null as unknown as number,
      p_odds: price,
      p_confidence: 3,
      p_reasoning: "Homepage quick pick",
    });
    setSubmitting(null);
    if (error) {
      toast.error(t("matchdayMarquee.pickError"));
      return;
    }
    triggerSuccessFeedback();
    toast.success(t("matchdayMarquee.pickSuccess"));
    setLocked({ selection, created_at: new Date().toISOString() });
    window.dispatchEvent(new Event("puntr:pick-posted"));
    window.dispatchEvent(new Event("puntr:kickoff:refresh"));
  }

  const challengeFixture: ChallengeFixture | null = fixture
    ? {
        id: fixture.id,
        home: fixture.home,
        away: fixture.away,
        competition: fixture.competition,
        kickoff_at: fixture.kickoff_at,
      }
    : null;
  const lockedLabel = locked
    ? locked.selection === "home"
      ? fixture?.home
      : locked.selection === "away"
        ? fixture?.away
        : t("matchdayMarquee.draw")
    : null;

  return (
    <section
      className="card-surface relative isolate overflow-hidden rounded-2xl"
      aria-labelledby="matchday-marquee-title"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-primary to-transparent" />
      <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-6">
        <p
          id="matchday-marquee-title"
          className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-primary"
        >
          <BrainCircuit className="size-4" aria-hidden /> {t("matchdayMarquee.eyebrow")}
        </p>
        <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary">
          {t("matchdayMarquee.liveData")}
        </span>
      </div>

      <div
        role="tablist"
        aria-label={t("matchdayMarquee.filters")}
        className="flex gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        {LEAGUES.map((league) => {
          const active = filter === league.key;
          return (
            <button
              key={league.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(league.key)}
              className={cn(
                "relative shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                active
                  ? "border-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:border-primary/50",
              )}
            >
              {active && (
                <motion.span
                  layoutId="active-league-pill"
                  className="absolute inset-0 rounded-full bg-primary"
                  transition={
                    reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 30 }
                  }
                />
              )}
              <span className="relative">{tf("marquee.leagues." + league.label)}</span>
            </button>
          );
        })}
      </div>

      <div className="border-t border-border" />
      {loading ? (
        <div className="space-y-4 p-6">
          <div className="h-4 w-36 animate-pulse rounded bg-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : failed ? (
        <p className="p-6 text-sm text-muted-foreground">{t("matchdayMarquee.loadError")}</p>
      ) : !fixture ? (
        <div className="p-6 text-center">
          <p className="font-semibold">{t("matchdayMarquee.emptyTitle")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("matchdayMarquee.emptyBody")}</p>
        </div>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={fixture.id}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
          >
            <div className="px-4 pb-5 pt-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <CompetitionBadge name={fixture.competition} />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground">
                  <Clock3 className="size-3.5" />
                  {formatDate(fixture.kickoff_at)} · {formatTime(fixture.kickoff_at)} SAST
                </span>
                {visible[0]?.reason && (
                  <span className="rounded-full bg-primary-soft px-2 py-1 text-[10px] font-semibold text-primary">
                    {t("matchdayMarquee.favouriteMatch")}
                  </span>
                )}
              </div>
              <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
                <div className="flex min-w-0 flex-col items-center gap-2 text-center">
                  <TeamLogo
                    team={fixture.home}
                    sport="soccer"
                    size="lg"
                    className="size-14 sm:size-16"
                  />
                  <span className="font-display text-sm font-bold leading-tight sm:text-base">
                    {fixture.home}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {t("matchdayMarquee.home")}
                  </span>
                </div>
                <span className="grid size-11 place-items-center rounded-full bg-ink text-xs font-extrabold tracking-wider text-ink-foreground shadow-[0_0_20px_color-mix(in_oklch,var(--primary)_35%,transparent)] ring-1 ring-primary/50">
                  VS
                </span>
                <div className="flex min-w-0 flex-col items-center gap-2 text-center">
                  <TeamLogo
                    team={fixture.away}
                    sport="soccer"
                    size="lg"
                    className="size-14 sm:size-16"
                  />
                  <span className="font-display text-sm font-bold leading-tight sm:text-base">
                    {fixture.away}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {t("matchdayMarquee.away")}
                  </span>
                </div>
              </div>
              <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="size-3.5" />
                {t("matchdayMarquee.venueUnavailable")}
              </p>
            </div>

            <div className="border-t border-border px-4 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">{t("matchdayMarquee.community")}</p>
                <span className="text-xs text-muted-foreground">
                  {t("matchdayMarquee.pickCount", { count: sentiment.total })}
                </span>
              </div>
              <div
                className="mt-3 flex h-2 overflow-hidden rounded-full bg-muted"
                aria-label={t("matchdayMarquee.sentimentLabel", sentiment)}
              >
                {(["home", "draw", "away"] as const).map((side) => (
                  <motion.span
                    key={side}
                    className={cn(
                      "h-full",
                      side === "home"
                        ? "bg-primary"
                        : side === "draw"
                          ? "bg-muted-foreground/50"
                          : "bg-primary/35",
                    )}
                    style={{ width: sentiment.total ? sentiment[side] + "%" : "0%" }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 120, damping: 18 }
                    }
                  />
                ))}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
                <span>{t("matchdayMarquee.homePercent", { percent: sentiment.home })}</span>
                <span>{t("matchdayMarquee.drawPercent", { percent: sentiment.draw })}</span>
                <span>{t("matchdayMarquee.awayPercent", { percent: sentiment.away })}</span>
              </div>
              <p className="mt-3 rounded-xl border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                <BrainCircuit className="mr-1 inline size-3.5 text-primary" />
                {formInsight ?? t("matchdayMarquee.aiUnavailable")}
              </p>
            </div>

            <div className="border-t border-border px-4 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">{t("matchdayMarquee.quickPick")}</p>
                {locked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-1 text-[10px] font-bold text-primary">
                    <Check className="size-3" />
                    {t("matchdayMarquee.locked", {
                      team: lockedLabel,
                      time: formatTime(locked.created_at),
                    })}
                  </span>
                )}
              </div>
              {!locked && (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(["home", "draw", "away"] as const).map((side) => {
                    const price =
                      side === "home" ? homeOdds : side === "draw" ? drawOdds : awayOdds;
                    return (
                      <button
                        key={side}
                        type="button"
                        disabled={
                          !hasCompleteOdds || !profile || !emailConfirmed || Boolean(submitting)
                        }
                        onClick={() => void lockPick(side)}
                        className="min-h-14 rounded-xl border border-border bg-card px-2 py-2 text-center transition-colors hover:border-primary/60 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span className="block truncate text-xs font-semibold">
                          {side === "home"
                            ? fixture.home
                            : side === "away"
                              ? fixture.away
                              : t("matchdayMarquee.draw")}
                        </span>
                        <span className="mt-1 block font-display text-sm font-bold tabular-nums">
                          {submitting === side ? "…" : price ? price.toFixed(2) : "—"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {!locked && !hasCompleteOdds && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("matchdayMarquee.oddsUnavailable")}
                </p>
              )}
              {!locked && (!profile || !emailConfirmed) && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("matchdayMarquee.profileRequired")}
                </p>
              )}
              <p className="mt-3 text-[11px] text-muted-foreground">
                {t("matchdayMarquee.quickPickNote")}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {fixture && (
        <div className="flex flex-wrap gap-2 border-t border-border px-4 py-4 sm:px-6">
          <Button asChild className="flex-1 rounded-xl">
            <Link to="/match/$fixtureId" params={{ fixtureId: fixture.id }}>
              {t("matchdayMarquee.fullIntelligence")} <ArrowRight className="ml-1 size-4" />
            </Link>
          </Button>
          {challengeFixture && (
            <ChallengeDialog
              fixtures={[challengeFixture]}
              trigger={
                <Button type="button" variant="outline" className="rounded-xl">
                  <Swords className="mr-1 size-4" />
                  {t("matchdayMarquee.challenge")}
                </Button>
              }
            />
          )}
        </div>
      )}
      <p className="px-4 pb-4 text-[11px] text-muted-foreground sm:px-6">
        {t("matchdayMarquee.responsibleGaming")}
      </p>
    </section>
  );
}
