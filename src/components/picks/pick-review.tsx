import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { getOnboardingVariant } from "@/lib/ab-testing";
import { analytics, trackEvent } from "@/lib/analytics";
import { formatShortDay, formatTime, odds as formatOdds } from "@/lib/format";
import { triggerSuccessFeedback } from "@/lib/interaction-feedback";
import { fetchMatchResultPrices } from "@/lib/pfie/markets/quotes.functions";
import { parseOdds, pickErrorKey } from "@/lib/picks";
import { DEFAULT_CONFIDENCE, type PickDraft } from "@/lib/quick-picks";
import { cn } from "@/lib/utils";

type Price = { odds: number; source: "market" | "bookmaker"; updatedAt: string };

/** Latest price for each drafted result: the market price first, then a verified bookmaker reference. */
async function loadPrices(drafts: PickDraft[]): Promise<Record<string, Price>> {
  const ids = drafts.map((d) => d.fixtureId);
  const [market, reference] = await Promise.all([
    fetchMatchResultPrices({ data: { fixtureIds: ids } }).catch((error: unknown) => {
      console.warn("quick pick prices unavailable", error);
      return {} as Awaited<ReturnType<typeof fetchMatchResultPrices>>;
    }),
    supabase
      .rpc("reference_odds", { p_fixture_ids: ids })
      .then(({ data, error }) => (error ? [] : (data ?? []))),
  ]);
  const out: Record<string, Price> = {};
  for (const d of drafts) {
    const live = market[d.fixtureId]?.[d.selection];
    const book = reference.find(
      (r) => r.fixture_id === d.fixtureId && r.market === "1X2" && r.selection === d.selection,
    );
    if (live) out[d.fixtureId] = { odds: live.odds, source: "market", updatedAt: live.updatedAt };
    else if (book)
      out[d.fixtureId] = {
        odds: Number(book.price),
        source: "bookmaker",
        updatedAt: book.captured_at,
      };
  }
  return out;
}

/**
 * Check, then lock. Odds and confidence are filled in so most members only press one button. A published market price
 * is used as it is (the same rule as the full pick form, so records stay comparable); without one the member types the
 * odds. Each pick goes through `create_prediction`; one that fails stays in the list with the reason.
 */
export function PickReview({
  drafts,
  onChange,
  onDone,
}: {
  drafts: PickDraft[];
  onChange: (next: PickDraft[]) => void;
  onDone: (locked: number) => void;
}) {
  const { t } = useTranslation("match");
  const { user } = useSession();
  const [prices, setPrices] = useState<Record<string, Price> | null>(null);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [confidence, setConfidence] = useState<Record<string, number>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const locked = useRef(0);

  // Asked again when a pick is changed; removing one needs no new prices.
  const key = drafts
    .map((d) => `${d.fixtureId}:${d.selection}`)
    .sort()
    .join("|");
  const loadedFor = useRef("");
  useEffect(() => {
    const wanted = key.split("|").filter(Boolean);
    const have = new Set(loadedFor.current.split("|"));
    if (wanted.every((k) => have.has(k))) return;
    let active = true;
    setPrices(null);
    void loadPrices(drafts).then((next) => {
      if (!active) return;
      loadedFor.current = key;
      setPrices(next);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const oddsFor = (d: PickDraft): number | null =>
    prices?.[d.fixtureId]?.odds ?? parseOdds(typed[d.fixtureId] ?? "");
  const ready = prices !== null && drafts.length > 0 && drafts.every((d) => oddsFor(d) !== null);
  const label = (d: PickDraft) =>
    d.selection === "draw" ? t("selection.draw") : t("share.toWin", { team: d[d.selection] });

  const lockAll = async () => {
    if (!user || !ready || busy) return;
    setBusy(true);
    setErrors({});
    const failed: Record<string, string> = {};
    let done = 0;
    for (const d of drafts) {
      const { error } = await supabase.rpc("create_prediction", {
        p_fixture_id: d.fixtureId,
        p_market: "1X2",
        p_selection: d.selection,
        // The generated types do not mark nullable arguments; the function accepts null for both.
        p_line: null as unknown as number,
        p_odds: oddsFor(d)!,
        p_confidence: confidence[d.fixtureId] ?? DEFAULT_CONFIDENCE,
        p_reasoning: null as unknown as string,
      });
      if (error) {
        failed[d.fixtureId] = pickErrorKey(error);
        continue;
      }
      done += 1;
      analytics.pickPosted("1X2", "soccer");
    }
    const left = drafts.filter((d) => failed[d.fixtureId]);
    if (done > 0) {
      locked.current += done;
      triggerSuccessFeedback();
      const { count } = await supabase
        .from("predictions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id);
      if (count === done) {
        analytics.userActivated();
        trackEvent("first_pick_locked", {
          method: "quick_pick",
          time_from_signup_sec: Math.max(
            0,
            Math.floor((Date.now() - Date.parse(user.created_at)) / 1000),
          ),
          variant: getOnboardingVariant(),
        });
      }
      trackEvent("quick_picks_locked", { count: done });
      window.dispatchEvent(new Event("puntr:pick-posted"));
      window.dispatchEvent(new Event("puntr:kickoff:refresh"));
    }
    setErrors(failed);
    setBusy(false);
    onChange(left);
    if (left.length === 0) onDone(locked.current);
  };

  const scale = useMemo(() => [1, 2, 3, 4, 5], []);

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {drafts.map((d) => {
          const price = prices?.[d.fixtureId];
          const value = confidence[d.fixtureId] ?? DEFAULT_CONFIDENCE;
          return (
            <li
              key={d.fixtureId}
              className="rounded-2xl border border-border bg-card p-4 text-left"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-lg font-extrabold leading-tight">{label(d)}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {d.home} v {d.away} · {formatShortDay(d.kickoffAt)}, {formatTime(d.kickoffAt)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onChange(drafts.filter((x) => x.fixtureId !== d.fixtureId))}
                  aria-label={t("quick.review.remove", { match: `${d.home} v ${d.away}` })}
                  className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                <div>
                  <label
                    htmlFor={`qp-odds-${d.fixtureId}`}
                    className="block text-xs font-semibold text-muted-foreground"
                  >
                    {t("quick.review.odds")}
                  </label>
                  {prices === null ? (
                    <span
                      className="mt-1 block h-11 w-24 animate-pulse rounded-lg bg-muted"
                      aria-hidden
                    />
                  ) : price ? (
                    <output
                      id={`qp-odds-${d.fixtureId}`}
                      className="mt-1 flex h-11 items-center font-display text-xl font-extrabold tnum"
                    >
                      {formatOdds(price.odds)}
                    </output>
                  ) : (
                    <Input
                      id={`qp-odds-${d.fixtureId}`}
                      inputMode="decimal"
                      placeholder="2.10"
                      value={typed[d.fixtureId] ?? ""}
                      onChange={(e) => setTyped((x) => ({ ...x, [d.fixtureId]: e.target.value }))}
                      className="mt-1 h-11 w-24 text-base tnum"
                    />
                  )}
                </div>
                <fieldset>
                  <legend className="text-xs font-semibold text-muted-foreground">
                    {t("quick.review.confidence")}
                  </legend>
                  <div className="mt-1 flex gap-1">
                    {scale.map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={value === n}
                        aria-label={t("quick.review.confidenceOf", { n })}
                        onClick={() => setConfidence((c) => ({ ...c, [d.fixtureId]: n }))}
                        className={cn(
                          "size-11 rounded-lg border text-sm font-semibold tnum transition-colors",
                          value === n
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border hover:border-primary/50",
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
              {prices !== null && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {price
                    ? t(
                        price.source === "market"
                          ? "quick.review.oddsMarket"
                          : "quick.review.oddsBook",
                        {
                          day: formatShortDay(price.updatedAt),
                          time: formatTime(price.updatedAt),
                        },
                      )
                    : t("quick.review.oddsManual")}
                </p>
              )}
              {errors[d.fixtureId] && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {t(`error.${errors[d.fixtureId]}`, { market: t("market.1X2") })}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">{t("form.permanent")}</p>
      <Button
        type="button"
        className="h-12 w-full rounded-xl text-base font-bold"
        disabled={!ready || busy}
        onClick={() => void lockAll()}
      >
        {busy ? t("form.submitting") : t("quick.review.lock", { count: drafts.length })}
      </Button>
    </div>
  );
}
