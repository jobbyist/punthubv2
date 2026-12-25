import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getOnboardingVariant } from "@/lib/ab-testing";
import { analytics, trackEvent } from "@/lib/analytics";
import { formatShortDay, formatTime, odds as formatOdds } from "@/lib/format";
import { triggerSuccessFeedback } from "@/lib/interaction-feedback";
import { priceOf, sourceOf, usePrices } from "@/lib/odds/prices";
import { pickErrorKey } from "@/lib/picks";
import { DEFAULT_CONFIDENCE, type PickDraft } from "@/lib/quick-picks";
import { cn } from "@/lib/utils";

/**
 * Check, then lock. Odds and confidence are filled in so most members only press one button. The odds are Puntr's, the
 * same as on the match page, and are never typed. Each pick goes through `create_prediction`; one that fails stays in
 * the list with the reason.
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
  const { boards } = usePrices(drafts.map((d) => d.fixtureId));
  const [confidence, setConfidence] = useState<Record<string, number>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const locked = useRef(0);

  const oddsFor = (d: PickDraft): number | null =>
    priceOf(boards?.[d.fixtureId], "1X2", d.selection);
  // A match without a price stays in the list with a note and does not hold up the others.
  const priced = drafts.filter((d) => oddsFor(d) !== null);
  const ready = boards !== null && priced.length > 0;
  const label = (d: PickDraft) =>
    d.selection === "draw" ? t("selection.draw") : t("share.toWin", { team: d[d.selection] });

  const lockAll = async () => {
    if (!user || !ready || busy) return;
    setBusy(true);
    setErrors({});
    const failed: Record<string, string> = {};
    let done = 0;
    for (const d of priced) {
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
    const left = drafts.filter((d) => failed[d.fixtureId] || !priced.includes(d));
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
          const board = boards?.[d.fixtureId];
          const price = oddsFor(d);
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
                  <p className="text-xs font-semibold text-muted-foreground">
                    {t("quick.review.odds")}
                  </p>
                  {boards === null ? (
                    <span
                      className="mt-1 block h-11 w-24 animate-pulse rounded-lg bg-muted"
                      aria-hidden
                    />
                  ) : (
                    <p className="mt-1 flex h-11 items-center font-display text-xl font-extrabold tnum">
                      {price === null ? "–" : formatOdds(price)}
                    </p>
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
              {boards !== null && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {board && price !== null
                    ? t(`picker.source.${sourceOf(board, "1X2")}`)
                    : t("error.no_price")}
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
        {busy ? t("form.submitting") : t("quick.review.lock", { count: priced.length })}
      </Button>
    </div>
  );
}
