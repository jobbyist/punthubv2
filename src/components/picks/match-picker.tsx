import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Camera, Check, ChevronDown, Layers3, ListChecks, Lock } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { FestiveJoinCard } from "@/components/growth/festive-join-card";
import { TickNumber } from "@/components/motion/kit";
import { PolymarketMark } from "@/components/odds/odds-source";
import { SlipDrawer } from "@/components/picks/slip-drawer";
import { PuntPicksLogo } from "@/components/puntpicks/puntpicks-logo";
import { useSession } from "@/components/session";
import { BuilderDrawer } from "@/components/slips/betslip-builder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useNow } from "@/hooks/use-now";
import { supabase } from "@/integrations/supabase/client";
import { getOnboardingVariant } from "@/lib/ab-testing";
import { analytics, trackEvent } from "@/lib/analytics";
import { formatTime, money, odds as formatOdds } from "@/lib/format";
import { triggerSuccessFeedback } from "@/lib/interaction-feedback";
import {
  priceOf,
  resultChances,
  sourceOf,
  usePrices,
  type FixturePriceBoard,
} from "@/lib/odds/prices";
import type { FixtureRow } from "@/lib/pick-data";
import { selectionLabel } from "@/lib/pick-labels";
import {
  canStack,
  legsOf,
  TICKET_ORDER,
  toggleLeg,
  type Ticket,
  type TicketLeg,
} from "@/lib/pick-ticket";
import {
  countdownTo,
  formatSpan,
  lockedBefore,
  parseStake,
  pickErrorKey,
  REASONING_MAX,
  SELECTIONS,
  type Market,
} from "@/lib/picks";
import { DEFAULT_CONFIDENCE } from "@/lib/quick-picks";
import { shareText, whatsappUrl } from "@/lib/referral";
import {
  createStackedPick,
  getMyStackedPicks,
  quoteStackedPick,
  type StackedLeg,
  type StackedPickRecord,
  type StackedQuoteResult,
} from "@/lib/stacked-picks.functions";
import { cn } from "@/lib/utils";

type Mode = "separate" | "stacked";
type Mine = { market: string; selection: string; odds: number };

/**
 * One place to call a match: every market with its price, one tap to pick, two or three taps to stack, and the
 * member's own bookmaker odds from a slip photo. Prices come from Puntr and are set again by the database when a pick
 * is locked, so nothing here is typed. A pick is final once locked: there is no edit or delete control.
 */
export function MatchPicker({
  fixture,
  onPosted,
  start = null,
  bare = false,
}: {
  fixture: FixtureRow;
  onPosted: () => void;
  /** A result already tapped elsewhere, chosen when the picker opens. */
  start?: "home" | "draw" | "away" | null;
  /** Inside a dark panel that already shows the match: no box, no countdown. */
  bare?: boolean;
}) {
  const { t } = useTranslation("match");
  const { loading, profile, user, emailConfirmed } = useSession();
  const now = useNow();
  const calm = useReducedMotion();
  const { boards, refresh } = usePrices(fixture.sport === "soccer" ? [fixture.id] : []);
  const board = boards?.[fixture.id] ?? null;

  const [ticket, setTicket] = useState<Ticket>(() => (start ? { "1X2": start } : {}));
  useEffect(() => {
    if (start) setTicket((current) => ({ ...current, "1X2": start }));
  }, [start]);
  const [tab, setTab] = useState<Market>("1X2");
  const [mode, setMode] = useState<Mode>("separate");
  const [quote, setQuote] = useState<StackedQuoteResult | null>(null);
  const [confidence, setConfidence] = useState(DEFAULT_CONFIDENCE);
  const [note, setNote] = useState("");
  const [stake, setStake] = useState("");
  const [extras, setExtras] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shared, setShared] = useState<string | null>(null);
  const [mine, setMine] = useState<Mine[]>([]);
  const [stacks, setStacks] = useState<StackedPickRecord[]>([]);
  const [slipOpen, setSlipOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);

  const teams = { home: fixture.home, away: fixture.away };
  const legs = useMemo(() => legsOf(ticket), [ticket]);
  const stackable = canStack(legs);
  const stacked = stackable && mode === "stacked";
  const memberId = profile && user ? user.id : null;

  const loadMine = useCallback(async () => {
    if (!memberId) return;
    const [own, combos] = await Promise.all([
      supabase
        .from("predictions")
        .select("market, selection, odds")
        .eq("user_id", memberId)
        .eq("fixture_id", fixture.id),
      getMyStackedPicks({ data: { fixtureId: fixture.id } }).catch(() => []),
    ]);
    setMine((own.data ?? []) as Mine[]);
    setStacks(combos);
  }, [memberId, fixture.id]);
  useEffect(() => void loadMine(), [loadMine]);

  // The combined price is asked for as soon as two markets can be stacked, so both options show a number.
  const legKey = JSON.stringify(legs);
  useEffect(() => {
    setQuote(null);
    const parts = JSON.parse(legKey) as TicketLeg[];
    if (!memberId || !canStack(parts)) return;
    let live = true;
    const timer = window.setTimeout(() => {
      quoteStackedPick({ data: { fixtureId: fixture.id, legs: parts as StackedLeg[] } })
        .then((q) => live && setQuote(q))
        .catch(() => live && setQuote({ ok: false, reason: "unavailable" }));
    }, 150);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [legKey, memberId, fixture.id]);

  const countdown = now ? countdownTo(fixture.kickoff_at, now) : null;
  const label = (leg: { market: string; selection: string }) => {
    const text = selectionLabel(t, { ...leg, line: null }, teams);
    return leg.market === "BTTS" ? t(`picker.btts.${leg.selection}`) : text;
  };

  const gate = (body: string, cta?: { to: "/join" | "/account/security"; text: string }) => (
    <section className="card-surface p-5">
      <p className="text-sm">{body}</p>
      {cta && (
        <Button asChild className="mt-3">
          <Link to={cta.to}>{cta.text}</Link>
        </Button>
      )}
    </section>
  );
  if (fixture.status !== "scheduled" || countdown?.state === "locked") {
    const key =
      fixture.status === "scheduled" || fixture.status === "live"
        ? "countdown.locked"
        : "countdown.closed";
    return (
      <div className="space-y-4">
        <section className="card-surface p-5" aria-live="polite">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Lock className="size-4" aria-hidden />{" "}
            {t(key, { time: formatTime(fixture.kickoff_at) })}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{t("form.permanent")}</p>
        </section>
        <StackRecord stacks={stacks} label={label} />
      </div>
    );
  }
  if (!loading && !user) return gate(t("form.signIn"), { to: "/join", text: t("form.signInCta") });
  if (!loading && user && !profile)
    return gate(t("form.needProfile"), { to: "/join", text: t("form.finishCta") });
  if (!loading && user && profile && !emailConfirmed)
    return gate(t("form.needEmailWhy"), { to: "/account/security", text: t("form.needEmailCta") });

  const own = mine.find((m) => m.market === tab);
  const singles = legs.map((l) => ({ ...l, odds: priceOf(board, l.market, l.selection) }));
  const stackPrice = quote?.ok ? quote.decimalOdds : null;
  const ready =
    legs.length > 0 && (stacked ? stackPrice !== null : singles.every((l) => l.odds !== null));
  const shownOdds = stacked ? stackPrice : singles.length === 1 ? (singles[0]?.odds ?? null) : null;
  const typedStake = parseStake(stake);
  const estimate =
    typedStake === null
      ? null
      : stacked || singles.length === 1
        ? shownOdds && typedStake * shownOdds
        : null;

  const tap = (market: Market, selection: string) => {
    setError(null);
    setShared(null);
    setTicket((current) => toggleLeg(current, market, selection));
    trackEvent("match_picker_tapped", { market, fixture_id: fixture.id });
  };

  const finish = async (count: number, share: string | null) => {
    triggerSuccessFeedback();
    setTicket({});
    setNote("");
    setStake("");
    setMode("separate");
    setShared(share);
    window.dispatchEvent(new Event("puntr:kickoff:refresh"));
    toast.success(t("picker.locked", { count }));
    await loadMine();
    onPosted();
  };

  const lockStack = async () => {
    const parts = legs as StackedLeg[];
    const result = await createStackedPick({ data: { fixtureId: fixture.id, legs: parts } }).catch(
      () => ({ ok: false as const, reason: "unavailable" }),
    );
    if (!result.ok) {
      setError(
        t(`picker.stackError.${STACK_ERRORS.has(result.reason) ? result.reason : "unavailable"}`),
      );
      return;
    }
    trackEvent("stacked_pick_locked", {
      fixture_id: fixture.id,
      leg_count: parts.length,
      combined_odds: result.pick.combined_odds,
    });
    window.dispatchEvent(new Event("puntr:stacked-pick-posted"));
    await finish(1, null);
  };

  const lockSingles = async () => {
    if (!profile || !user) return;
    let done = 0;
    let share: string | null = null;
    for (const leg of singles) {
      const { data: row, error: err } = await supabase.rpc("create_prediction", {
        p_fixture_id: fixture.id,
        p_market: leg.market,
        p_selection: leg.selection,
        // The generated types do not mark nullable arguments. The database sets the odds itself and ignores p_odds.
        p_line: null as unknown as number,
        p_odds: leg.odds as number,
        p_confidence: confidence,
        p_reasoning: (note.trim() || null) as string,
      });
      if (err) {
        const key = pickErrorKey(err);
        setError(t(`error.${key}`, { market: t(`market.${leg.market}`) }));
        if (done > 0) {
          // Keep the parts that failed on the ticket and show what was locked.
          setTicket((current) => {
            const next = { ...current };
            for (const l of singles.slice(0, done)) delete next[l.market];
            return next;
          });
          await loadMine();
        }
        onPosted();
        return;
      }
      done += 1;
      analytics.pickPosted(leg.market, fixture.sport);
      window.dispatchEvent(new Event("puntr:pick-posted"));
      if (row && !share) {
        const name = label(leg);
        share = shareText({
          label:
            leg.market === "1X2" && leg.selection !== "draw"
              ? t("share.toWin", { team: name })
              : name,
          odds: formatOdds(Number(row.odds)),
          lockedBefore: lockedBefore(row.created_at, fixture.kickoff_at),
          fixtureId: fixture.id,
          code: profile.referral_code,
        });
      }
    }
    const { count } = await supabase
      .from("predictions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id);
    if (count === done) {
      analytics.userActivated();
      trackEvent("first_pick_locked", {
        fixture_id: fixture.id,
        time_from_signup_sec: Math.max(
          0,
          Math.floor((Date.now() - new Date(user.created_at).getTime()) / 1000),
        ),
        variant: getOnboardingVariant(),
      });
      window.setTimeout(
        () =>
          window.dispatchEvent(
            new CustomEvent("puntr:pwa:trigger", { detail: { reason: "first_pick" } }),
          ),
        5_000,
      );
    }
    await finish(done, share);
  };

  const lock = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      // A page left open may show an older price. If it moved by more than 3%, show the new one before locking.
      const fresh = (await refresh())[fixture.id];
      const moved =
        !stacked &&
        singles.some((l) => {
          const next = priceOf(fresh, l.market, l.selection);
          return next !== null && l.odds !== null && Math.abs(next - l.odds) / l.odds > 0.03;
        });
      if (moved) {
        setError(t("picker.moved"));
        return;
      }
      await (stacked ? lockStack() : lockSingles());
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <section
        id="match-picker"
        aria-labelledby="match-picker-title"
        className={cn("stage scroll-mt-24 overflow-hidden", !bare && "rounded-[1.75rem]")}
      >
        <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 p-5 pb-3">
          <div>
            <h2 id="match-picker-title" className="text-2xl">
              {t("picker.title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("picker.sub")}</p>
          </div>
          <p className="text-sm font-semibold text-primary tnum">
            {!bare && countdown && t("countdown.locksIn", { span: formatSpan(countdown) })}
            {fixture.pick_points ? (
              <span className="ml-2 font-normal text-muted-foreground">
                {t("pickPoints", { count: fixture.pick_points })}
              </span>
            ) : null}
          </p>
        </header>

        <div className="space-y-4 px-3 pb-5">
          {board && <WhoWins board={board} teams={teams} calm={Boolean(calm)} />}
          <div role="tablist" aria-label={t("picker.markets")} className="flex gap-1.5">
            {TICKET_ORDER.map((market) => {
              const on = tab === market;
              const chosen = ticket[market] || mine.some((m) => m.market === market);
              return (
                <button
                  key={market}
                  type="button"
                  role="tab"
                  id={`mp-tab-${market}`}
                  aria-selected={on}
                  aria-controls="mp-panel"
                  onClick={() => setTab(market)}
                  className={cn(
                    "relative flex min-h-11 flex-auto items-center justify-center rounded-full px-2 text-[13px] font-semibold whitespace-nowrap transition-colors",
                    on
                      ? "bg-foreground text-background"
                      : "bg-muted text-foreground hover:bg-border",
                  )}
                >
                  {t(`picker.tab.${market}`)}
                  {chosen && (
                    <span
                      className={cn(
                        "absolute top-1 right-2.5 size-2 rounded-full",
                        on ? "bg-background" : "bg-primary",
                      )}
                      aria-hidden
                    />
                  )}
                </button>
              );
            })}
          </div>
          <div id="mp-panel" role="tabpanel" aria-labelledby={`mp-tab-${tab}`}>
            {own ? (
              <p className="flex min-h-[5.5rem] items-center gap-2 rounded-2xl bg-primary-soft px-4 text-sm font-semibold">
                <Check className="size-4 shrink-0 text-primary" aria-hidden />
                {t("picker.yours", { pick: label(own), odds: formatOdds(Number(own.odds)) })}
              </p>
            ) : (
              <div
                className={cn(
                  "grid gap-2",
                  SELECTIONS[tab].length === 3 ? "grid-cols-3" : "grid-cols-2",
                )}
              >
                {SELECTIONS[tab].map((selection, i) => {
                  const active = ticket[tab] === selection;
                  const price = priceOf(board, tab, selection);
                  return (
                    <motion.button
                      key={`${tab}:${selection}`}
                      type="button"
                      aria-pressed={active}
                      disabled={busy || (boards !== null && price === null)}
                      onClick={() => tap(tab, selection)}
                      {...(calm
                        ? {}
                        : {
                            initial: { opacity: 0, y: 8 },
                            animate: { opacity: 1, y: 0 },
                            transition: { duration: 0.25, delay: i * 0.04 },
                            whileTap: { scale: 0.97 },
                          })}
                      className={cn(
                        "flex min-h-[5.5rem] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-1.5 py-2 text-center transition-colors disabled:opacity-50",
                        active
                          ? "border-primary bg-primary-soft"
                          : "border-border bg-card hover:border-primary/60",
                      )}
                    >
                      <span className="text-[13px] font-semibold leading-tight">
                        {selectionLabel(t, { market: tab, selection, line: null }, teams)}
                      </span>
                      {boards === null ? (
                        <span className="h-6 w-12 animate-pulse rounded bg-muted" aria-hidden />
                      ) : (
                        <span className="font-display text-2xl font-extrabold leading-none tnum">
                          {price === null ? "–" : formatOdds(price)}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>
          <p
            role="status"
            className="flex min-h-7 items-center px-1.5 text-[13px] text-muted-foreground"
          >
            {board ? (
              sourceOf(board, tab) === "market" ? (
                <PolymarketMark />
              ) : (
                t("picker.source.puntr")
              )
            ) : boards !== null ? (
              t("error.no_price")
            ) : null}
          </p>
        </div>

        <AnimatePresence initial={false}>
          {legs.length > 0 && (
            <motion.div
              key="ticket"
              initial={calm ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={calm ? { opacity: 1 } : { opacity: 1, height: "auto" }}
              exit={calm ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: calm ? 0 : 0.22 }}
              className="overflow-hidden bg-card"
            >
              <div className="space-y-4 p-5">
                {legs.length > 1 && (
                  <div
                    role="radiogroup"
                    aria-label={t("picker.modeLabel")}
                    className="grid grid-cols-2 gap-2"
                  >
                    {(["separate", "stacked"] as const).map((m) => {
                      const on = m === (stacked ? "stacked" : "separate");
                      return (
                        <button
                          key={m}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          disabled={m === "stacked" && !stackable}
                          onClick={() => setMode(m)}
                          className={cn(
                            "rounded-xl border-2 bg-pitch p-3 text-left transition-colors disabled:opacity-50",
                            on ? "border-primary" : "border-border hover:border-primary/50",
                          )}
                        >
                          <span className="flex items-center gap-1.5 text-sm font-bold">
                            {m === "stacked" && (
                              <Layers3 className="size-4 text-primary" aria-hidden />
                            )}
                            {t(`picker.mode.${m}`, { count: legs.length })}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {m === "stacked" && !stackable
                              ? t("picker.mode.noStack")
                              : t(`picker.mode.${m}Hint`)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <ul className="space-y-1.5">
                  {singles.map((l) => (
                    <li
                      key={l.market}
                      className="flex items-baseline justify-between gap-3 text-sm"
                    >
                      <span className="font-semibold">{label(l)}</span>
                      <span className="tnum text-muted-foreground">
                        {l.odds === null ? "–" : formatOdds(l.odds)}
                      </span>
                    </li>
                  ))}
                  {stacked && (
                    <li
                      className="flex items-baseline justify-between gap-3 border-t border-border pt-2"
                      aria-live="polite"
                    >
                      <span className="text-sm font-bold">{t("picker.together")}</span>
                      <span className="font-display text-2xl font-extrabold tnum">
                        {stackPrice === null ? (
                          quote ? (
                            "–"
                          ) : (
                            <span className="inline-block h-6 w-14 animate-pulse rounded bg-muted" />
                          )
                        ) : (
                          <TickNumber value={stackPrice} format={formatOdds} />
                        )}
                      </span>
                    </li>
                  )}
                </ul>
                {stacked && quote && !quote.ok && (
                  <p role="status" className="text-sm text-destructive">
                    {t(
                      `picker.stackError.${STACK_ERRORS.has(quote.reason) ? quote.reason : "unavailable"}`,
                    )}
                  </p>
                )}
                {stacked && <p className="text-xs text-muted-foreground">{t("picker.stackWhy")}</p>}

                {!stacked && (
                  <fieldset>
                    <legend className="text-xs font-semibold text-muted-foreground">
                      {t("quick.review.confidence")}
                    </legend>
                    <div className="mt-1.5 flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          aria-pressed={confidence === n}
                          aria-label={t("quick.review.confidenceOf", { n })}
                          onClick={() => setConfidence(n)}
                          className={cn(
                            "size-11 rounded-lg border bg-pitch text-sm font-semibold tnum transition-colors",
                            confidence === n
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-primary/50",
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}

                <button
                  type="button"
                  aria-expanded={extras}
                  onClick={() => setExtras((x) => !x)}
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
                >
                  {t("picker.extras")}
                  <ChevronDown
                    className={cn("size-4 transition-transform", extras && "rotate-180")}
                    aria-hidden
                  />
                </button>
                {extras && (
                  <div className="space-y-4">
                    {!stacked && (
                      <div className="space-y-1.5">
                        <Label htmlFor="mp-note">{t("form.reasoning")}</Label>
                        <Textarea
                          id="mp-note"
                          rows={2}
                          maxLength={REASONING_MAX}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          className="bg-pitch"
                        />
                        <p className="text-xs text-muted-foreground">{t("form.reasoningHint")}</p>
                      </div>
                    )}
                    {(stacked || singles.length === 1) && (
                      <div className="space-y-1.5">
                        <Label htmlFor="mp-stake">{t("form.stake")}</Label>
                        <Input
                          id="mp-stake"
                          inputMode="decimal"
                          placeholder="100"
                          value={stake}
                          onChange={(e) => setStake(e.target.value)}
                          className="max-w-40 bg-pitch tnum"
                        />
                        {stake.trim() && typedStake === null && (
                          <p role="status" className="text-xs text-destructive">
                            {t("form.stakeInvalid")}
                          </p>
                        )}
                        {estimate ? (
                          <p className="text-sm" aria-live="polite">
                            {t("form.estimatedReturn")}:{" "}
                            <strong className="tnum">{money(estimate)}</strong>
                          </p>
                        ) : null}
                        <p className="text-xs text-muted-foreground">
                          {t("form.estimateDisclaimer")}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button
                  type="button"
                  disabled={!ready || busy}
                  onClick={() => void lock()}
                  className="h-14 w-full rounded-2xl text-base font-bold"
                >
                  <Lock className="size-4" aria-hidden />
                  {busy
                    ? t("form.submitting")
                    : shownOdds !== null
                      ? t("picker.lockAt", { odds: formatOdds(shownOdds) })
                      : stacked
                        ? t("picker.mode.stacked")
                        : t("quick.review.lock", { count: legs.length })}
                </Button>
                <p className="text-xs text-muted-foreground">{t("form.permanent")}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {fixture.sport === "soccer" && user && (
          <div className="border-t border-border p-5">
            <button
              type="button"
              onClick={() => {
                trackEvent("match_picker_slip_opened", { fixture_id: fixture.id });
                setSlipOpen(true);
              }}
              className="flex w-full items-center gap-4 rounded-2xl border-2 border-primary/40 bg-primary-soft p-4 text-left transition-colors hover:border-primary"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                <Camera className="size-6" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-base font-extrabold leading-tight">
                  {t("picker.slip.title")}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                  {t("picker.slip.body")}
                </span>
              </span>
            </button>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Tool
                onClick={() => {
                  trackEvent("match_picker_builder_opened", { fixture_id: fixture.id });
                  setBuilderOpen(true);
                }}
                icon={<ListChecks className="size-5 text-primary" aria-hidden />}
                title={t("picker.builder.title")}
                body={t("picker.builder.body")}
              />
              <Link
                to="/puntpicks"
                onClick={() =>
                  trackEvent("match_picker_puntpicks_opened", { fixture_id: fixture.id })
                }
                className={TOOL}
              >
                <PuntPicksLogo onInk className="h-5 origin-left scale-85" />
                <span className="mt-2 block text-xs leading-snug text-muted-foreground">
                  {t("picker.puntpicks")}
                </span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {shared && (
        <section className="card-surface border-primary p-5" aria-live="polite">
          <h3 className="text-lg">{t("share.title")}</h3>
          <p className="mt-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">{shared}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <a
                href={whatsappUrl(shared)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => analytics.shareClicked("pick")}
              >
                {t("share.whatsapp")}
              </a>
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                void navigator.clipboard
                  .writeText(shared)
                  .then(() => {
                    analytics.shareClicked("pick");
                    toast.success(t("share.copied"));
                  })
                  .catch(() => undefined)
              }
            >
              {t("share.copy")}
            </Button>
          </div>
        </section>
      )}
      {shared && <FestiveJoinCard placement="after_pick" />}
      <StackRecord stacks={stacks} label={label} />

      {user && (
        <SlipDrawer
          open={slipOpen}
          onOpenChange={setSlipOpen}
          userId={user.id}
          onDone={() => {
            void loadMine();
            onPosted();
          }}
        />
      )}
      <BuilderDrawer open={builderOpen} onOpenChange={setBuilderOpen} fixtureId={fixture.id} />
    </div>
  );
}

/** The chances behind the match-result odds, so the numbers mean something at a glance. */
function WhoWins({
  board,
  teams,
  calm,
}: {
  board: FixturePriceBoard;
  teams: { home: string; away: string };
  calm: boolean;
}) {
  const { t } = useTranslation("match");
  const chances = resultChances(board);
  if (!chances) return null;
  const [home, draw, away] = chances;
  const lead = home >= away ? "home" : "away";
  const best = Math.max(home, away);
  const gap = Math.abs(home - away);
  const headline = gap < 6 ? "close" : best >= 55 ? "clear" : "slight";
  const parts = [
    { key: "home", value: home, name: teams.home },
    { key: "draw", value: draw, name: t("selection.draw") },
    { key: "away", value: away, name: teams.away },
  ];
  return (
    <div className="rounded-3xl bg-card p-4">
      <h3 className="font-display text-xl font-extrabold leading-tight">
        {t(`picker.who.${headline}`, { team: teams[lead] })}
      </h3>
      <ul className="mt-3 flex gap-1">
        {parts.map((p, i) => (
          <li key={p.key} className="min-w-14" style={{ flex: `${p.value} 1 0%` }}>
            <motion.span
              {...(calm
                ? {}
                : {
                    initial: { scaleX: 0 },
                    animate: { scaleX: 1 },
                    transition: { duration: 0.7, delay: i * 0.1, ease: [0.2, 0.8, 0.2, 1] },
                  })}
              style={{ transformOrigin: "left" }}
              className={cn(
                "flex h-12 items-center justify-center rounded-md font-display text-lg font-extrabold tnum",
                i === 0 && "rounded-l-2xl",
                i === 2 && "rounded-r-2xl",
                p.key === lead ? "bg-primary text-primary-foreground" : "bg-border text-foreground",
              )}
            >
              {p.value}%
            </motion.span>
            <span className="mt-1.5 block text-center text-xs leading-tight text-muted-foreground">
              {p.name}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const TOOL =
  "rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50";

function Tool(p: { onClick: () => void; icon: ReactNode; title: string; body: string }) {
  return (
    <button type="button" onClick={p.onClick} className={TOOL}>
      <span className="flex items-center gap-2 text-sm font-bold">
        {p.icon}
        {p.title}
      </span>
      <span className="mt-2 block text-xs leading-snug text-muted-foreground">{p.body}</span>
    </button>
  );
}

/** Reasons the database gives for not pricing or locking a combination. Each has copy; a test checks it. */
export const STACK_ERROR_KEYS = [
  "fixture_unavailable",
  "fixture_locked",
  "invalid_legs",
  "invalid_selection",
  "duplicate_market",
  "model_unavailable",
  "combination_not_priced",
  "combination_out_of_range",
  "account_restricted",
  "email_not_confirmed",
  "daily_limit",
  "duplicate_stacked_pick",
  "unavailable",
] as const;
const STACK_ERRORS = new Set<string>(STACK_ERROR_KEYS);

function StackRecord({
  stacks,
  label,
}: {
  stacks: StackedPickRecord[];
  label: (leg: { market: string; selection: string }) => string;
}) {
  const { t } = useTranslation("match");
  if (!stacks.length) return null;
  return (
    <section className="card-surface p-5" aria-labelledby="stack-record-title">
      <h3 id="stack-record-title" className="flex items-center gap-2 text-base">
        <Layers3 className="size-4 text-primary" aria-hidden /> {t("picker.record.title")}
      </h3>
      <ul className="mt-3 space-y-2">
        {stacks.map((s) => (
          <li
            key={s.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold">{s.legs.map(label).join(" + ")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t(`picker.record.${s.result ?? "open"}`)}
              </p>
            </div>
            <span className="shrink-0 font-display text-base font-extrabold tnum">
              {formatOdds(s.combined_odds)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
