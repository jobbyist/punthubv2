import { Link } from "@tanstack/react-router";
import { Loader2, X } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PuntAiLogo } from "@/components/punt-ai-logo";
import { useSession } from "@/components/session";
import { SlipAnalysisView } from "@/components/slips/slip-analysis";
import { Button } from "@/components/ui/button";
import { analytics, trackEvent } from "@/lib/analytics";
import { formatShortDay, formatTime, odds as formatOdds, pct } from "@/lib/format";
import { combine, type FixtureOdds } from "@/lib/odds/fair";
import { BUILDER, type SlipAnalysis } from "@/lib/slips/builder";
import { analyseSlip } from "@/lib/slips/builder.functions";
import { priceOf, toSlipDraft, type SlipPick } from "@/lib/slips/builder-state";
import { publishSlip, saveSlipDraft, slipErrorKey } from "@/lib/slips/slips-data";
import { openTopUp } from "@/lib/topup";
import { cn } from "@/lib/utils";

/** The slip itself: picks, how they add up, and what to do next. Shown beside the matches or in a bottom sheet. */
export function SlipPanel({
  picks,
  odds,
  onChange,
  label,
}: {
  picks: SlipPick[];
  odds: Record<string, FixtureOdds>;
  onChange: (next: SlipPick[]) => void;
  label: (p: SlipPick) => string;
}) {
  const { t } = useTranslation("slips");
  const { user } = useSession();
  const [busy, setBusy] = useState<"analyse" | "save" | "lock" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locking, setLocking] = useState(false);
  const [confidence, setConfidence] = useState(3);
  const [result, setResult] = useState<{ key: string; analysis: SlipAnalysis } | null>(null);

  const key = picks.map((p) => `${p.fixtureId}:${p.market}:${p.selection}`).join("|");
  const price = (p: SlipPick) => priceOf(odds[p.fixtureId], p);
  const total = combine(picks.map(price));
  const analysis = result?.key === key ? result.analysis : null;

  async function analyse() {
    setBusy("analyse");
    setError(null);
    try {
      const legs = picks.map(({ fixtureId, market, selection }) => ({
        fixtureId,
        market,
        selection,
      }));
      const r = await analyseSlip({ data: { legs } });
      trackEvent("builder_analysis", { outcome: r.ok ? "ok" : r.error, legs: legs.length });
      if (r.ok) setResult({ key, analysis: r.analysis });
      else {
        setError(t(`builder.errors.${r.error}`, { cost: BUILDER.credits }));
        if (r.error === "upgrade_required")
          openTopUp({ placement: "betslip_builder", need: BUILDER.credits });
      }
    } catch (e) {
      console.error("slip analysis failed", e);
      setError(t("builder.errors.unavailable"));
    } finally {
      setBusy(null);
    }
  }

  async function store(lock: boolean) {
    if (!user) return;
    setBusy(lock ? "lock" : "save");
    setError(null);
    try {
      const id = await saveSlipDraft(toSlipDraft(picks, price, total?.odds ?? null), {
        userId: user.id,
        source: "manual",
        showStake: false,
        note: "",
        image: null,
      });
      analytics.slipCreated("manual");
      if (lock) {
        const r = await publishSlip(id, confidence);
        analytics.slipPublished(r.picks);
        window.dispatchEvent(new Event("puntr:pick-posted"));
        toast.success(t("builder.lockedDone", { count: r.picks }));
        onChange([]);
      } else toast.success(t("builder.saved"));
      setLocking(false);
    } catch (e) {
      setError(t(`errors.${slipErrorKey(e)}`));
    } finally {
      setBusy(null);
    }
  }

  if (!picks.length)
    return (
      <div className="py-6 text-center">
        <EmptySlip />
        <p className="mt-4 text-sm text-pitch-muted">{t("builder.empty")}</p>
      </div>
    );

  return (
    <div className="space-y-4">
      <MotionConfig reducedMotion="user">
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {picks.map((p) => {
              const own = price(p);
              return (
                <motion.li
                  key={p.fixtureId}
                  layout
                  initial={{ opacity: 0, y: -10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 24 }}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="flex items-center gap-2 rounded-2xl bg-pitch-raised py-2 pl-4 pr-1"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug text-ink-foreground">{label(p)}</p>
                    <p className="text-[13px] leading-snug text-pitch-muted">
                      {p.home} v {p.away}, {formatShortDay(p.kickoffAt)} {formatTime(p.kickoffAt)}
                    </p>
                  </div>
                  <span className="font-display text-lg font-extrabold tnum text-ink-foreground">
                    {own ? formatOdds(own.odds) : "–"}
                  </span>
                  <button
                    type="button"
                    disabled={busy !== null}
                    aria-label={t("builder.remove", { match: `${p.home} v ${p.away}` })}
                    onClick={() => onChange(picks.filter((x) => x.fixtureId !== p.fixtureId))}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-pitch-muted transition-colors hover:text-ink-foreground"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </MotionConfig>

      {total ? (
        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-pitch-raised px-4 py-3">
            <dt className="text-[13px] text-pitch-muted">{t("builder.combined")}</dt>
            <dd className="font-display text-3xl font-extrabold tnum text-ink-foreground">
              {formatOdds(total.odds)}
            </dd>
          </div>
          <div className="rounded-2xl bg-pitch-raised px-4 py-3">
            <dt className="text-[13px] text-pitch-muted">{t("builder.chance")}</dt>
            <dd className="font-display text-3xl font-extrabold tnum text-volt">
              {total.p < 0.01 ? "<1%" : pct(total.p)}
            </dd>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-pitch-line">
              <span
                className="block h-full rounded-full bg-volt transition-[width] duration-500"
                style={{ width: `${Math.max(2, total.p * 100)}%` }}
              />
            </span>
          </div>
          <p className="col-span-2 text-[13px] leading-snug text-pitch-muted">
            {t("builder.chanceHint")}
          </p>
        </dl>
      ) : (
        <p className="text-[13px] text-pitch-muted">{t("builder.partial")}</p>
      )}

      {user ? (
        locking ? (
          <div className="space-y-3 rounded-2xl bg-pitch-raised p-4">
            <h4 className="font-display text-lg font-extrabold text-ink-foreground">
              {t("builder.lockTitle")}
            </h4>
            <p className="text-sm text-pitch-muted">{t("builder.lockBody")}</p>
            <fieldset>
              <legend className="text-sm font-semibold text-ink-foreground">
                {t("builder.confidence.ask")}
              </legend>
              <div className="mt-2 flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={confidence === n}
                    onClick={() => setConfidence(n)}
                    className={cn(
                      "h-11 flex-1 rounded-xl font-bold tnum",
                      confidence === n
                        ? "bg-volt text-volt-ink"
                        : "bg-pitch-line text-ink-foreground",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="flex gap-2">
              <Button className="flex-1" disabled={busy !== null} onClick={() => void store(true)}>
                {busy === "lock" && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {t("builder.lockGo", { count: picks.length })}
              </Button>
              <Button variant="outline" disabled={busy !== null} onClick={() => setLocking(false)}>
                {t("builder.back")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <Button
              size="lg"
              className="w-full"
              disabled={busy !== null}
              onClick={() => void analyse()}
            >
              {busy === "analyse" && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {busy === "analyse" ? t("builder.working") : t("builder.analyse")}
            </Button>
            <p className="text-center text-[13px] text-pitch-muted">
              {t("builder.analyseCost", { cost: BUILDER.credits })}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" disabled={busy !== null} onClick={() => void store(false)}>
                {t("builder.save")}
              </Button>
              <Button
                variant="outline"
                disabled={busy !== null || !total}
                onClick={() => setLocking(true)}
              >
                {t("builder.lock")}
              </Button>
            </div>
            {!total && <p className="text-[13px] text-pitch-muted">{t("builder.lockNeedsOdds")}</p>}
          </div>
        )
      ) : (
        <div>
          <Button asChild size="lg" className="w-full">
            <Link to="/join" search={{ mode: "create", next: "/betslip-builder" }}>
              {t("builder.join")}
            </Link>
          </Button>
          <p className="mt-2 text-center text-[13px] text-pitch-muted">{t("builder.joinHint")}</p>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-2xl bg-pitch-raised p-4 text-sm text-ink-foreground">
          {error}
        </p>
      )}

      {analysis && (
        <div className="space-y-3 rounded-2xl bg-pitch-raised p-4">
          <PuntAiLogo onInk />
          <SlipAnalysisView analysis={analysis} picks={picks} label={label} />
        </div>
      )}

      <details className="text-[13px] text-pitch-muted">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
          {t("builder.costMore")}
        </summary>
        <p className="leading-relaxed">
          {t("builder.cost", {
            cost: BUILDER.credits,
            day: BUILDER.proPerDay,
            month: BUILDER.proPerMonth,
            payg: BUILDER.paygPerDay,
          })}
        </p>
      </details>
    </div>
  );
}

/** An empty slip with three waiting lines. */
function EmptySlip() {
  return (
    <svg viewBox="0 0 120 96" className="mx-auto h-24" fill="none" aria-hidden="true">
      <path
        d="M22 8a8 8 0 0 1 8-8h60a8 8 0 0 1 8 8v80l-9.5-6-9.5 6-9.5-6-9.5 6-9.5-6-9.5 6-9.5-6-9.5 6Z"
        fill="var(--pitch-raised)"
      />
      {[20, 38, 56].map((y, i) => (
        <g key={y} className="puntr-blink" style={{ animationDelay: `${i * 0.35}s` }}>
          <rect x="34" y={y} width="34" height="7" rx="3.5" fill="var(--pitch-line)" />
          <rect x="74" y={y} width="12" height="7" rx="3.5" fill="var(--volt)" opacity=".55" />
        </g>
      ))}
    </svg>
  );
}
