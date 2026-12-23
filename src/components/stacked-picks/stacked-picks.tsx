import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Layers3, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import type { FixtureRow } from "@/lib/pick-data";
import {
  createStackedPick,
  getMyStackedPicks,
  quoteStackedPick,
  type StackedLeg,
  type StackedMarket,
  type StackedPickRecord,
  type StackedQuote,
  type StackedQuoteResult,
} from "@/lib/stacked-picks.functions";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const MARKET_ORDER: StackedMarket[] = ["1X2", "BTTS", "OU25"];

const MARKET_OPTIONS: Record<
  StackedMarket,
  { title: string; options: { value: string; label: string }[] }
> = {
  "1X2": {
    title: "Match Result (1X2)",
    options: [
      { value: "home", label: "Home win" },
      { value: "draw", label: "Draw" },
      { value: "away", label: "Away win" },
    ],
  },
  BTTS: {
    title: "Both Teams to Score",
    options: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ],
  },
  OU25: {
    title: "Over / Under 2.5 Goals",
    options: [
      { value: "over", label: "Over 2.5" },
      { value: "under", label: "Under 2.5" },
    ],
  },
};

const labelFor = (market: StackedMarket, selection: string) =>
  MARKET_OPTIONS[market].options.find((option) => option.value === selection)?.label ?? selection;

const marketTitle = (market: StackedMarket) => MARKET_OPTIONS[market].title;

const quoteErrorCopy: Record<string, string> = {
  fixture_unavailable: "This fixture is not available for stacked picks.",
  fixture_locked: "This fixture has already locked.",
  invalid_legs: "Choose two or three different markets.",
  invalid_selection: "One of those selections is not supported.",
  duplicate_market: "Choose only one outcome from each market.",
  model_unavailable: "The PFIE scoreline model does not have a recent price for this fixture yet.",
  combination_not_priced: "This combination has no supported scoreline outcomes.",
  combination_out_of_range: "This combination falls outside the supported odds range.",
  account_restricted: "Stacked picks are unavailable while an account restriction is active.",
  email_not_confirmed: "Confirm your email before locking a stacked pick.",
  daily_limit: "You have reached today's pick limit.",
  duplicate_stacked_pick: "You have already locked this exact combination.",
  unavailable: "Stacked picks are temporarily unavailable. Please try again.",
};

function formatOdds(value: number) {
  return Number.isFinite(value) ? value.toFixed(2) : "–";
}

function statusLabel(pick: StackedPickRecord) {
  if (pick.result === "won") return "Won";
  if (pick.result === "lost") return "Lost";
  if (pick.result === "void") return "Void";
  return "Locked · awaiting result";
}

/** Same-fixture combination builder. Combined odds come from the PFIE joint scoreline distribution. */
export function StackedPicks({ fixture }: { fixture: FixtureRow }) {
  const { isSignedIn } = useSession();
  const [open, setOpen] = useState(false);
  const [selectionByMarket, setSelectionByMarket] = useState<
    Partial<Record<StackedMarket, string>>
  >({});
  const [quote, setQuote] = useState<StackedQuoteResult | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [locking, setLocking] = useState(false);
  const [history, setHistory] = useState<StackedPickRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const legs = useMemo(
    () =>
      MARKET_ORDER.flatMap((market) =>
        selectionByMarket[market]
          ? [{ market, selection: selectionByMarket[market]! } satisfies StackedLeg]
          : [],
      ),
    [selectionByMarket],
  );

  useEffect(() => {
    if (!isSignedIn || fixture.sport !== "soccer") return;
    let active = true;
    setHistoryLoading(true);
    getMyStackedPicks({ data: { fixtureId: fixture.id } })
      .then((rows) => {
        if (active) setHistory(rows);
      })
      .catch((error: unknown) => {
        console.warn("Could not load stacked picks", error);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fixture.id, fixture.sport, isSignedIn]);

  useEffect(() => {
    if (!open || legs.length < 2) {
      setQuote(null);
      setQuoteLoading(false);
      return;
    }
    let active = true;
    setQuote(null);
    setQuoteLoading(true);
    const timer = window.setTimeout(() => {
      quoteStackedPick({ data: { fixtureId: fixture.id, legs } })
        .then((result) => {
          if (active) setQuote(result);
        })
        .catch((error: unknown) => {
          console.error("Stacked pick quote failed", error);
          if (active) setQuote({ ok: false, reason: "unavailable" });
        })
        .finally(() => {
          if (active) setQuoteLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [fixture.id, legs, open]);

  if (!isSignedIn || fixture.sport !== "soccer" || fixture.status !== "scheduled") return null;

  const toggleSelection = (market: StackedMarket, selection: string) => {
    setSelectionByMarket((current) => ({
      ...current,
      [market]: current[market] === selection ? undefined : selection,
    }));
  };

  const removeLeg = (market: StackedMarket) => {
    setSelectionByMarket((current) => {
      const next = { ...current };
      delete next[market];
      return next;
    });
  };

  const lockPick = async () => {
    if (!quote?.ok || legs.length < 2 || locking) return;
    setLocking(true);
    const result = await createStackedPick({ data: { fixtureId: fixture.id, legs } }).catch(
      (error: unknown) => {
        console.error("Stacked pick lock failed", error);
        return { ok: false as const, reason: "unavailable" };
      },
    );
    setLocking(false);

    if (!result.ok) {
      toast.error(quoteErrorCopy[result.reason] ?? quoteErrorCopy.unavailable);
      return;
    }

    setHistory((current) =>
      [result.pick, ...current.filter((pick) => pick.id !== result.pick.id)].slice(0, 10),
    );
    trackEvent("stacked_pick_locked", {
      fixture_id: fixture.id,
      leg_count: legs.length,
      combined_odds: result.pick.combined_odds,
      pricing_model: quote.modelVersion,
    });
    window.dispatchEvent(new Event("puntr:stacked-pick-posted"));
    toast.success("Stacked pick locked to your record.");
    setSelectionByMarket({});
    setQuote(null);
    setOpen(false);
  };

  const currentQuote = quote?.ok ? (quote as StackedQuote) : null;

  return (
    <section className="card-surface space-y-3 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Layers3 className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base font-extrabold">Stacked Picks</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Combine two or three markets from this match into one linked prediction.
          </p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground">
          Soccer
        </span>
      </div>
      <Button className="w-full" variant="outline" onClick={() => setOpen(true)}>
        <Layers3 className="size-4" aria-hidden="true" />
        Build a stacked pick
      </Button>

      {history.length > 0 && (
        <div className="space-y-2" aria-label="Your stacked picks for this fixture">
          <p className="text-xs font-bold text-muted-foreground">Your locked combinations</p>
          {history.slice(0, 3).map((pick) => (
            <div
              key={pick.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">
                  {pick.legs.map((leg) => labelFor(leg.market, leg.selection)).join(" · ")}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{statusLabel(pick)}</p>
              </div>
              <span className="shrink-0 font-display text-sm font-extrabold tabular-nums">
                {formatOdds(pick.combined_odds)}x
              </span>
            </div>
          ))}
        </div>
      )}
      {historyLoading && history.length === 0 && (
        <p className="text-xs text-muted-foreground">Loading your stacked picks…</p>
      )}

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="mx-auto max-h-[92dvh] w-full max-w-2xl overflow-hidden rounded-t-[28px] border-border bg-background">
          <DrawerHeader className="mx-auto w-full max-w-xl px-4 pb-3 pt-5 text-left">
            <div className="flex items-center gap-2 text-primary">
              <Layers3 className="size-5" aria-hidden="true" />
              <span className="text-xs font-bold">Stacked Picks</span>
              <span className="ml-auto rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
                {legs.length}/3 markets
              </span>
              <DrawerClose asChild>
                <button
                  type="button"
                  aria-label="Close stacked picks"
                  className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </DrawerClose>
            </div>
            <DrawerTitle className="mt-3 font-display text-xl font-extrabold tracking-tight">
              {fixture.home} vs {fixture.away}
            </DrawerTitle>
            <DrawerDescription className="text-sm leading-relaxed">
              Choose one outcome from each market. Select at least two markets to price the
              combination.
            </DrawerDescription>
          </DrawerHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            <div className="mx-auto max-w-xl space-y-3">
              {MARKET_ORDER.map((market) => {
                const picked = selectionByMarket[market];
                return (
                  <section key={market} className="rounded-2xl border border-border bg-card p-3.5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h3 className="text-sm font-bold">{marketTitle(market)}</h3>
                      {picked && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary">
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Added
                        </span>
                      )}
                    </div>
                    <div
                      className={cn("grid gap-2", market === "1X2" ? "grid-cols-3" : "grid-cols-2")}
                    >
                      {MARKET_OPTIONS[market].options.map((option) => {
                        const active = picked === option.value;
                        return (
                          <button
                            type="button"
                            key={option.value}
                            aria-pressed={active}
                            onClick={() => toggleSelection(market, option.value)}
                            className={cn(
                              "min-h-12 rounded-xl border px-2 py-2 text-xs font-semibold transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                              active
                                ? "border-primary bg-primary/10 text-primary shadow-sm"
                                : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-muted/40",
                            )}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              <section className="rounded-2xl border border-border bg-muted/20 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">Your stacked pick</h3>
                  <span className="text-[10px] text-muted-foreground">
                    {legs.length} selections
                  </span>
                </div>
                {legs.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Your selected markets will appear here.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {legs.map((leg) => {
                      const legQuote = currentQuote?.legs.find(
                        (item) => item.market === leg.market && item.selection === leg.selection,
                      );
                      return (
                        <li
                          key={leg.market}
                          className="flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-2.5"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                            <span className="text-[10px] font-bold">{leg.market}</span>
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] text-muted-foreground">
                              {marketTitle(leg.market)}
                            </p>
                            <p className="truncate text-sm font-semibold">
                              {labelFor(leg.market, leg.selection)}
                            </p>
                          </div>
                          {legQuote && (
                            <span className="shrink-0 font-display text-sm font-bold tabular-nums">
                              {formatOdds(legQuote.decimalOdds)}
                            </span>
                          )}
                          <button
                            type="button"
                            aria-label={`Remove ${marketTitle(leg.market)} selection`}
                            onClick={() => removeLeg(leg.market)}
                            className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {legs.length >= 2 && (
                <section
                  aria-live="polite"
                  className="rounded-2xl border border-primary/30 bg-primary/[0.04] p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-muted-foreground">
                        Combined decimal odds
                      </p>
                      {quoteLoading ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Calculating joint price…
                        </p>
                      ) : currentQuote ? (
                        <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-primary">
                          {formatOdds(currentQuote.decimalOdds)}x
                        </p>
                      ) : (
                        <p className="mt-1 text-sm font-semibold text-muted-foreground">
                          {quote && !quote.ok
                            ? (quoteErrorCopy[quote.reason] ?? "Price unavailable")
                            : "Price unavailable"}
                        </p>
                      )}
                    </div>
                    {currentQuote && (
                      <span className="rounded-full bg-primary/10 px-3 py-1.5 text-[10px] font-bold text-primary">
                        PFIE model
                      </span>
                    )}
                  </div>
                  {currentQuote && (
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border/70 pt-3 text-xs">
                      <div>
                        <p className="text-muted-foreground">Joint probability</p>
                        <p className="mt-0.5 font-semibold tabular-nums">
                          {(currentQuote.impliedProbability * 100).toFixed(2)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Expected goals</p>
                        <p className="mt-0.5 font-semibold tabular-nums">
                          {currentQuote.expectedGoals.home.toFixed(2)} –{" "}
                          {currentQuote.expectedGoals.away.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  )}
                  <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                    Price calculated from the shared PFIE scoreline distribution. The combined
                    probability is evaluated directly; individual leg odds are not multiplied.
                  </p>
                  {!currentQuote && quote && !quote.ok && (
                    <p role="alert" className="mt-2 text-xs font-medium text-destructive">
                      {quoteErrorCopy[quote.reason] ?? quoteErrorCopy.unavailable}
                    </p>
                  )}
                </section>
              )}
            </div>
          </div>

          <DrawerFooter className="border-t border-border bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            <div className="mx-auto w-full max-w-xl">
              <Button
                className="h-12 w-full"
                disabled={!currentQuote || quoteLoading || locking}
                onClick={() => void lockPick()}
              >
                {locking ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                )}
                {locking ? "Locking stacked pick…" : "Lock stacked pick"}
              </Button>
              <p className="mt-2 text-center text-[10px] leading-relaxed text-muted-foreground">
                All selections must win for the combination to win. This is a prediction record, not
                a wager. 18+.
              </p>
            </div>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </section>
  );
}
