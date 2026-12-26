import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, BrainCircuit, Check, Clock3, MapPin, Swords } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useMyPicks, useMyPicksReady } from "@/lib/match/my-picks";
import {
  ALL_LEAGUES,
  inLeague,
  leaguesWithFixtures,
  LOCKED_HOLD_MS,
  MARQUEE_DAYS,
  openForMember,
  upNextIds,
  type LeagueFilter,
} from "@/lib/matchday-marquee";
import { fetchPicksForFixture, type PickRow } from "@/lib/pick-data";
import { priceOf, usePrices } from "@/lib/odds/prices";
import { useNow } from "@/hooks/use-now";
import { useTeamForms } from "@/hooks/use-team-forms";
import { useInsight } from "@/components/match/live-match-card";
import { formatDate, formatTime } from "@/lib/format";
import { triggerSuccessFeedback } from "@/lib/interaction-feedback";
import { cn } from "@/lib/utils";

/** New fixtures and moved kick-offs reach a page left open. */
const REFRESH_MS = 5 * 60_000;
const NONE: ReadonlySet<string> = new Set();
/** The database refused the pick because this match can no longer be picked: move on from it. */
const CLOSED = /kickoff_passed|fixture_not_open|fixture_not_found|duplicate key/;

type Outcome = "home" | "draw" | "away";

export function LiveMatchdayMarquee() {
  const { t } = useTranslation("home");
  const { t: tf } = useTranslation("fixtures");
  const { user, profile, emailConfirmed } = useSession();
  const reduceMotion = useReducedMotion();
  const [fixtures, setFixtures] = useState<UpcomingFixture[]>([]);
  const [favourites, setFavourites] = useState<Favourites>(EMPTY_FAVOURITES);
  const [filter, setFilter] = useState<LeagueFilter>(ALL_LEAGUES);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [picks, setPicks] = useState<PickRow[]>([]);
  const [submitting, setSubmitting] = useState<Outcome | null>(null);
  // The pick just locked here stays on screen for a moment, then the next match takes its place.
  const [held, setHeld] = useState<{
    fixture: UpcomingFixture;
    selection: Outcome;
    created_at: string;
  } | null>(null);
  // Matches picked or closed in this visit, before the shared picks have caught up.
  const [done, setDone] = useState<readonly string[]>([]);
  const [stacked, setStacked] = useState<readonly string[] | null>(null);
  const now = useNow(15_000);
  const myPicks = useMyPicks();
  const myPicksReady = useMyPicksReady();
  const lastLoad = useRef(0);
  const userId = user?.id;

  const load = useCallback(async () => {
    lastLoad.current = Date.now();
    const [rows, favs] = await Promise.all([
      fetchUpcomingFixtures({ sport: "soccer", days: MARQUEE_DAYS, limit: 400 }),
      userId
        ? fetchFavourites(userId).catch(() => EMPTY_FAVOURITES)
        : Promise.resolve(EMPTY_FAVOURITES),
    ]);
    return { rows, favs };
  }, [userId]);

  useEffect(() => {
    let active = true;
    const run = () =>
      load()
        .then(({ rows, favs }) => {
          if (!active) return;
          setFixtures(rows);
          setFavourites(favs);
          setFailed(false);
        })
        .catch((error: unknown) => {
          console.error("matchday marquee fixtures failed", error);
          if (active) setFailed(true);
        })
        .finally(() => active && setLoading(false));
    setLoading(true);
    void run();
    const timer = window.setInterval(() => {
      // A hidden tab waits: coming back to it refreshes the list (onVisible below).
      if (document.visibilityState === "visible") void run();
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastLoad.current > 60_000)
        void run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  // A stacked pick is a locked pick too, so its match makes way as well.
  useEffect(() => {
    setStacked(null);
    setDone([]);
    setHeld(null);
    if (!userId) {
      setStacked([]);
      return;
    }
    let active = true;
    const read = async () => {
      const { data, error } = await supabase
        .from("stacked_picks")
        .select("fixture_id")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) console.warn("stacked picks unavailable", error.message);
      if (active) setStacked((prev) => data?.map((row) => row.fixture_id) ?? prev ?? []);
    };
    const onPosted = () => void read();
    onPosted();
    window.addEventListener("puntr:pick-posted", onPosted);
    return () => {
      active = false;
      window.removeEventListener("puntr:pick-posted", onPosted);
    };
  }, [userId]);

  useEffect(() => {
    if (!held) return;
    const timer = window.setTimeout(() => setHeld(null), LOCKED_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [held]);

  const picked = useMemo(
    () => new Set([...Object.keys(myPicks), ...(stacked ?? []), ...done]),
    [myPicks, stacked, done],
  );
  const open = useMemo(
    () => (now ? openForMember(fixtures, now, picked) : []),
    [fixtures, now, picked],
  );
  const ranked = useMemo(
    () => rankForMember(open, favourites, (name) => coverageKeyFor(name)),
    [open, favourites],
  );
  const leagues = useMemo(
    () => (now ? leaguesWithFixtures(held ? [held.fixture, ...open] : open, now) : []),
    [open, held, now],
  );
  // A league that has run out of matches takes its tab with it, and the member lands back on all leagues.
  const tab = leagues.some((league) => league.key === filter) ? filter : ALL_LEAGUES;
  useEffect(() => {
    if (tab !== filter && !loading) setFilter(tab);
  }, [tab, filter, loading]);
  // Keep the chosen league in view in the sideways list, without moving the page.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = row.current;
    const button = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!list || !button) return;
    const from = list.getBoundingClientRect();
    const to = button.getBoundingClientRect();
    list.scrollTo({
      left: list.scrollLeft + to.left - from.left - (from.width - to.width) / 2,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [tab, reduceMotion]);
  const next = ranked.find(({ fixture: f }) => inLeague(f, tab)) ?? null;
  const fixture = held?.fixture ?? next?.fixture ?? null;
  const favouriteMatch = !held && Boolean(next?.reason);
  const locked = held;
  // Nothing left to pick because the member has picked it all, not because there are no matches.
  const allPicked = Boolean(now) && !fixture && openForMember(fixtures, now!, NONE).length > 0;
  const pending = loading || !now || !myPicksReady || stacked === null;
  const priceIds = useMemo(
    () =>
      upNextIds(
        ranked.map((r) => r.fixture),
        leagues,
      ),
    [ranked, leagues],
  );
  const { forms } = useTeamForms([fixture?.home ?? "", fixture?.away ?? ""]);
  const formInsight = useInsight(fixture?.home ?? "", fixture?.away ?? "", forms);
  const { boards } = usePrices(priceIds);
  const board = fixture ? boards?.[fixture.id] : null;
  const homeOdds = priceOf(board, "1X2", "home") ?? undefined;
  const drawOdds = priceOf(board, "1X2", "draw") ?? undefined;
  const awayOdds = priceOf(board, "1X2", "away") ?? undefined;
  const hasCompleteOdds = [homeOdds, drawOdds, awayOdds].every(
    (price) => typeof price === "number" && price >= 1.01,
  );

  const fixtureId = fixture?.id;
  useEffect(() => {
    setPicks([]);
    if (!fixtureId) return;
    let active = true;
    void fetchPicksForFixture(fixtureId)
      .catch(() => [])
      .then((rows) => active && setPicks(rows.filter((pick) => pick.market === "1X2")));
    return () => {
      active = false;
    };
  }, [fixtureId]);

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
      if (CLOSED.test(error.message)) setDone((ids) => [...ids, fixture.id]);
      return;
    }
    triggerSuccessFeedback();
    toast.success(t("matchdayMarquee.pickSuccess"));
    setHeld({ fixture, selection, created_at: new Date().toISOString() });
    setDone((ids) => [...ids, fixture.id]);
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
          className="flex items-center gap-2 text-xs font-bold text-primary"
        >
          <BrainCircuit className="size-4" aria-hidden /> {t("matchdayMarquee.eyebrow")}
        </p>
        <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary">
          {t("matchdayMarquee.liveData")}
        </span>
      </div>

      {!pending && leagues.length > 0 && (
        <div
          ref={row}
          role="group"
          aria-label={t("matchdayMarquee.filters")}
          className="flex gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {[{ key: ALL_LEAGUES, name: tf("marquee.allLeagues") } as const, ...leagues].map(
              (league) => {
                const active = tab === league.key;
                return (
                  <motion.button
                    key={league.key}
                    layout={reduceMotion ? false : "position"}
                    exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.9 }}
                    transition={{ duration: reduceMotion ? 0 : 0.2 }}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setHeld(null);
                      setFilter(league.key);
                    }}
                    className={cn(
                      "relative isolate inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border text-sm font-semibold transition-colors",
                      league.key === ALL_LEAGUES ? "px-4" : "pl-2 pr-4",
                      active
                        ? "border-primary text-primary-foreground"
                        : "border-border text-muted-foreground hover:border-primary/50",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="active-league-pill"
                        className="absolute inset-0 -z-10 rounded-full bg-primary"
                        transition={
                          reduceMotion
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 380, damping: 30 }
                        }
                      />
                    )}
                    {league.key !== ALL_LEAGUES && (
                      <CompetitionBadge name={league.name} showName={false} alt="" />
                    )}
                    <span className="whitespace-nowrap">{league.name}</span>
                  </motion.button>
                );
              },
            )}
          </AnimatePresence>
        </div>
      )}

      <div className="border-t border-border" />
      {pending ? (
        <div className="space-y-4 p-6">
          <div className="h-4 w-36 animate-pulse rounded bg-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : failed && !fixtures.length ? (
        <p className="p-6 text-sm text-muted-foreground">{t("matchdayMarquee.loadError")}</p>
      ) : !fixture ? (
        <div className="p-6 text-center">
          <p className="font-display text-lg font-bold">
            {allPicked ? t("matchdayMarquee.allPickedTitle") : t("matchdayMarquee.emptyTitle")}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {allPicked ? t("matchdayMarquee.allPickedBody") : t("matchdayMarquee.emptyBody")}
          </p>
          <Button asChild className="mt-4 h-11 rounded-xl px-5">
            <Link to="/discover">{t("hero.cta.discover")}</Link>
          </Button>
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
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-foreground">
                  <Clock3 className="size-3.5" />
                  {formatDate(fixture.kickoff_at)} · {formatTime(fixture.kickoff_at)}
                </span>
                {favouriteMatch && (
                  <span className="rounded-full bg-primary-soft px-2 py-1 text-xs font-semibold text-primary">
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
                  <span className="text-xs text-muted-foreground">{t("matchdayMarquee.home")}</span>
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
                  <span className="text-xs text-muted-foreground">{t("matchdayMarquee.away")}</span>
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
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-1 text-xs font-bold text-primary">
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
              {locked && (
                <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-sm font-semibold text-accent-foreground">
                  {ranked.length
                    ? t("matchdayMarquee.nextUp")
                    : t("matchdayMarquee.allPickedTitle")}
                </p>
              )}
              {!locked && boards !== null && !hasCompleteOdds && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("matchdayMarquee.oddsUnavailable")}
                </p>
              )}
              {!locked && (!profile || !emailConfirmed) && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("matchdayMarquee.profileRequired")}
                </p>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                {t("matchdayMarquee.quickPickNote")}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {!pending && fixture && (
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
      <p className="px-4 pb-4 text-xs text-muted-foreground sm:px-6">
        {t("matchdayMarquee.responsibleGaming")}
      </p>
    </section>
  );
}
