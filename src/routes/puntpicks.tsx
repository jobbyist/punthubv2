import { createFileRoute, Link } from "@tanstack/react-router";
import "@/components/punt-feature-experience.css";
import { ArrowRight, Dices, ListChecks, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  FeatureHero,
  FeatureSectionHeading,
  featureHeroPrimary,
  featureHeroSecondary,
} from "@/components/feature/feature-hero";
import { AppShell } from "@/components/layout/app-shell";
import { PuntPicksLogo } from "@/components/puntpicks/puntpicks-logo";
import { RgNotice } from "@/components/rg-notice";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePuntPicksStatus } from "@/hooks/use-puntpicks-status";
import { trackEvent } from "@/lib/analytics";
import { PUNTPICKS_FACT_KEYS, PUNTPICKS_HOW_KEYS } from "@/lib/feature-pages";
import { headT } from "@/lib/i18n/head";
import { formatDateTime, odds as formatOdds } from "@/lib/format";
import { priceOf, usePrices } from "@/lib/odds/prices";
import { parseOdds } from "@/lib/picks";
import {
  PUNTPICKS_TIERS,
  type PuntPicksError,
  type PuntPicksMode,
  type PuntPicksTier,
} from "@/lib/puntpicks";
import {
  getPuntPicksRun,
  listPuntPicksFixtures,
  lockPuntPick,
  runPuntPicks,
  skipPuntPick,
  type PuntPicksDraft,
  type PuntPicksRunView,
  type SlateFixture,
} from "@/lib/puntpicks.functions";
import { openTopUp } from "@/lib/topup";
import { cn } from "@/lib/utils";

type Search = { fixture?: string; mode?: PuntPicksMode };

export const Route = createFileRoute("/puntpicks")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s["fixture"] === "string" && /^[0-9a-f-]{36}$/i.test(s["fixture"])
      ? { fixture: s["fixture"] }
      : {}),
    ...(s["mode"] === "top5" || s["mode"] === "surprise" || s["mode"] === "selected"
      ? { mode: s["mode"] }
      : {}),
  }),
  head: ({ match }) => {
    const t = headT(match.context.locale, "puntpicks");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/puntpicks" }],
      meta: [{ title: t("meta.title") }, { name: "description", content: t("meta.description") }],
    };
  },
  component: PuntPicksPage,
});

function PuntPicksPage() {
  const { t } = useTranslation("puntpicks");
  const status = usePuntPicksStatus();
  const [dismissed, setDismissed] = useState(false);
  const search = Route.useSearch();
  const [runId, setRunId] = useState<string | null>(null);
  const resumed = status?.state === "ready" ? status.latestRunId : null;
  const activeRunId = runId ?? (dismissed ? null : resumed);
  const accessState = status?.state;
  useEffect(() => {
    // Once per visit, when access is known.
    if (accessState) trackEvent("puntpicks_viewed", { status: accessState });
  }, [accessState]);

  const prices = status?.state === "ready" ? status.prices : null;
  const factValue = (k: (typeof PUNTPICKS_FACT_KEYS)[number]) =>
    k === "pro"
      ? t("hero.facts.proValue")
      : prices
        ? t("price.each", { count: prices[k] })
        : t(`tier.${k}.title`);

  return (
    <AppShell>
      <div className="puntpicks-experience">
        <FeatureHero
          logo={<PuntPicksLogo onInk className="text-2xl sm:text-3xl" />}
          badge={
            <span className="rounded-full border border-white/25 px-3 py-1 text-xs font-bold text-ink-foreground/80">
              {t("hero.badge")}
            </span>
          }
          title={t("hero.title")}
          lead={t("lead")}
          actions={
            <>
              {status?.state === "signed_out" ? (
                <Link to="/join" className={featureHeroPrimary}>
                  {t("hero.join")} <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              ) : (
                <a href="#studio" className={featureHeroPrimary}>
                  {t("hero.start")} <ArrowRight className="size-4" aria-hidden="true" />
                </a>
              )}
              <a href="#how" className={featureHeroSecondary}>
                {t("hero.how")}
              </a>
            </>
          }
          facts={PUNTPICKS_FACT_KEYS.map((k) => ({
            key: k,
            value: factValue(k),
            label: t(`hero.facts.${k}`),
          }))}
          aside={<ExampleDraft />}
        />
        <nav
          aria-label={t("nav.label")}
          className="mb-6 flex gap-2 overflow-x-auto border-b border-border pb-3 text-sm font-semibold"
        >
          <a href="#studio" className="shrink-0 rounded-full bg-ink px-4 py-2 text-ink-foreground">
            {t("nav.studio")}
          </a>
          <a
            href="#how"
            className="shrink-0 rounded-full border border-border px-4 py-2 hover:border-primary"
          >
            {t("nav.how")}
          </a>
        </nav>
        <div id="studio" className="scroll-mt-24 space-y-6">
          {status === null && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
          {status?.state === "signed_out" && (
            <div className="card-surface flex flex-wrap items-center justify-between gap-4 p-5">
              <p className="text-sm">{t("signIn")}</p>
              <Button asChild>
                <Link to="/join">{t("signInCta")}</Link>
              </Button>
            </div>
          )}
          {(status?.state === "off" || status?.state === "blocked") && (
            <p className="rounded-xl border border-border bg-muted p-4 text-sm">
              {t(status.state === "off" ? "off" : "blocked")}
            </p>
          )}
          {status?.state === "ready" &&
            (activeRunId ? (
              <Review
                runId={activeRunId}
                onDone={() => {
                  setRunId(null);
                  setDismissed(true);
                }}
              />
            ) : (
              <Start
                status={status}
                initialFixture={search.fixture}
                initialMode={search.mode}
                onRun={(id) => {
                  setDismissed(false);
                  setRunId(id);
                }}
              />
            ))}
        </div>
        <section id="how" aria-labelledby="pp-how" className="mt-10 scroll-mt-24 space-y-4">
          <h2 id="pp-how" className="text-xl sm:text-2xl">
            {t("how.title")}
          </h2>
          <ol className="grid gap-3 md:grid-cols-3">
            {PUNTPICKS_HOW_KEYS.map((k, i) => (
              <li key={k} className="relative overflow-hidden rounded-2xl bg-surface p-5">
                <span className="absolute inset-x-0 top-0 h-1 bg-primary" aria-hidden="true" />
                <p className="font-display text-2xl font-extrabold text-primary" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-2 text-base">{t(`how.${k}Title`)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {t(`how.${k}`)}
                </p>
              </li>
            ))}
          </ol>
        </section>
        <RgNotice variant="compact" className="mt-8" />
      </div>
    </AppShell>
  );
}

/** A static example of a draft card for the hero, so visitors see what PuntPicks gives before they sign in. */
function ExampleDraft() {
  const { t } = useTranslation("puntpicks");
  return (
    <figure
      className="rounded-2xl bg-card p-5 text-card-foreground shadow-lift"
      aria-label={t("example.label")}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-muted-foreground">{t("example.label")}</span>
        <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary">
          {t("tier.deep.title")}
        </span>
      </div>
      <p className="mt-3 font-display text-lg font-extrabold">{t("example.fixture")}</p>
      <p className="text-xs text-muted-foreground">{t("example.meta")}</p>
      <div className="mt-3 space-y-2 rounded-xl border border-border p-3">
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <span className="font-bold">{t("example.pick")}</span>
          <span className="text-muted-foreground">{t("example.confidence")}</span>
        </div>
        <ConfidenceBar value={3} />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("example.reason")}</p>
      <div
        className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-4"
        aria-hidden="true"
      >
        <span className="flex flex-col gap-1 text-xs font-semibold">
          {t("example.odds")}
          <span className="flex h-10 w-20 items-center rounded-lg border border-input px-3 text-sm font-normal">
            2.10
          </span>
        </span>
        <span className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground">
          {t("review.lock")}
        </span>
        <span className="inline-flex h-10 items-center rounded-lg border border-input px-4 text-sm font-semibold">
          {t("review.skip")}
        </span>
      </div>
      <figcaption className="mt-3 text-[11px] text-muted-foreground">
        {t("example.note")}
      </figcaption>
    </figure>
  );
}

/** Confidence (1 to 5) as a bar. */
function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(5, value)) * 20;
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true">
      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Start({
  status,
  initialFixture,
  initialMode,
  onRun,
}: {
  status: Extract<NonNullable<ReturnType<typeof usePuntPicksStatus>>, { state: "ready" }>;
  initialFixture: string | undefined;
  initialMode: PuntPicksMode | undefined;
  onRun: (runId: string) => void;
}) {
  const { t } = useTranslation("puntpicks");
  const [mode, setMode] = useState<PuntPicksMode>(
    initialFixture ? "selected" : (initialMode ?? "top5"),
  );
  const [tier, setTier] = useState<PuntPicksTier>("quick");
  const [fixtures, setFixtures] = useState<SlateFixture[] | null>(null);
  const [chosen, setChosen] = useState<string[]>(initialFixture ? [initialFixture] : []);
  const [count, setCount] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PuntPicksError | null>(null);

  useEffect(() => {
    void listPuntPicksFixtures()
      .then(setFixtures)
      .catch(() => setFixtures([]));
  }, []);

  const effective: PuntPicksTier = mode === "surprise" ? "quick" : tier;
  const n =
    mode === "selected"
      ? Math.min(chosen.length, status.maxPerRun)
      : mode === "top5"
        ? Math.min(5, status.maxPerRun)
        : Math.min(count, status.maxPerRun);
  const n2 = Math.min(n, status.leftToday);
  const unit = status.prices[effective];
  const total = unit * n2;
  // Whole drafts come out of the month's credits first, the rest out of the member's own.
  const covered = Math.min(n2, Math.floor(status.left / unit)) * unit;
  const short = status.balance < total - covered;

  const toggle = (id: string) =>
    setChosen((c) =>
      c.includes(id) ? c.filter((x) => x !== id) : c.length < status.maxPerRun ? [...c, id] : c,
    );

  const run = async () => {
    setBusy(true);
    setError(null);
    const props = { kind: mode, variant: effective, count: n2 };
    trackEvent("puntpicks_run_started", props);
    try {
      const res = await runPuntPicks({ data: { mode, tier, fixtureIds: chosen, count } });
      if (!res.ok) {
        trackEvent("puntpicks_run_failed", { error_code: res.code });
        setError(res.code);
        if (res.code === "insufficient_credits" || res.code === "fair_use_reached")
          openTopUp({ placement: "puntpicks", use: "drafts", need: Math.max(1, total - covered) });
        return;
      }
      trackEvent("puntpicks_run_created", props);
      onRun(res.runId);
    } catch {
      trackEvent("puntpicks_run_failed", { error_code: "unavailable" });
      setError("unavailable");
    } finally {
      setBusy(false);
    }
  };

  const MODE_ICONS = { selected: ListChecks, top5: TrendingUp, surprise: Dices } as const;
  const tile = (on: boolean) =>
    cn(
      "rounded-xl border p-4 text-left text-sm transition-colors",
      on
        ? "border-primary bg-primary-soft ring-1 ring-primary"
        : "border-border bg-card hover:border-primary",
    );

  return (
    <section
      aria-labelledby="pp-start"
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start"
    >
      <h2 id="pp-start" className="sr-only">
        {t("start.title")}
      </h2>
      <div className="min-w-0 space-y-6">
        <div className="space-y-3">
          <FeatureSectionHeading eyebrow={t("steps.one")} title={t("start.modeLabel")} />
          <div
            role="radiogroup"
            aria-label={t("start.modeLabel")}
            className="grid gap-3 sm:grid-cols-3"
          >
            {(["selected", "top5", "surprise"] as const).map((m) => {
              const Icon = MODE_ICONS[m];
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={tile(mode === m)}
                >
                  <Icon
                    className={cn("size-5", mode === m ? "text-primary" : "text-foreground")}
                    aria-hidden="true"
                  />
                  <span className="mt-2 block font-bold">{t(`mode.${m}.title`)}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t(`mode.${m}.body`)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <FeatureSectionHeading eyebrow={t("steps.two")} title={t("steps.tierTitle")} />
          {mode !== "surprise" ? (
            <div
              role="radiogroup"
              aria-label={t("start.tierLabel")}
              className="grid gap-3 sm:grid-cols-2"
            >
              {PUNTPICKS_TIERS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={tier === k}
                  onClick={() => setTier(k)}
                  className={tile(tier === k)}
                >
                  <span className="block font-bold">
                    {t(`tier.${k}.title`)} · {t("price.each", { count: status.prices[k] })}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t(`tier.${k}.body`)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">
              {t("mode.surprise.note")}
            </p>
          )}
        </div>

        {mode === "selected" && (
          <fieldset className="space-y-3" aria-labelledby="pp-fixtures">
            <FeatureSectionHeading
              id="pp-fixtures"
              eyebrow={t("steps.three")}
              title={t("start.pick", { max: status.maxPerRun })}
            />
            {fixtures === null && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
            {fixtures?.length === 0 && (
              <p className="text-sm text-muted-foreground">{t("start.noFixtures")}</p>
            )}
            {fixtures && fixtures.length > 0 && (
              <ul className="max-h-96 divide-y divide-border overflow-y-auto rounded-xl border border-border">
                {fixtures.map((f) => (
                  <li key={f.id}>
                    <label
                      className={cn(
                        "flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 text-sm hover:bg-muted/60",
                        chosen.includes(f.id) && "bg-primary-soft/60",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={chosen.includes(f.id)}
                        onChange={() => toggle(f.id)}
                        className="size-4 accent-primary"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {f.home} v {f.away}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {f.competition} · {formatDateTime(f.kickoffAt)}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        )}
        {mode === "surprise" && (
          <div className="space-y-3">
            <FeatureSectionHeading eyebrow={t("steps.three")} title={t("start.howMany")} />
            <Label htmlFor="pp-count" className="sr-only">
              {t("start.howMany")}
            </Label>
            <Input
              id="pp-count"
              type="number"
              min={1}
              max={status.maxPerRun}
              value={count}
              onChange={(e) =>
                setCount(Math.min(status.maxPerRun, Math.max(1, Number(e.target.value) || 1)))
              }
              className="w-24"
            />
          </div>
        )}
      </div>

      <aside
        aria-label={t("run.title")}
        className="card-surface space-y-3 p-5 lg:sticky lg:top-24"
        aria-live="polite"
      >
        <p className="font-display text-lg font-extrabold">{t("run.title")}</p>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{t("run.fixtures")}</dt>
            <dd className="font-bold tnum">{n2}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{t("run.tier")}</dt>
            <dd className="font-bold">{t(`tier.${effective}.title`)}</dd>
          </div>
        </dl>
        <p className="border-t border-border pt-3 text-sm font-bold">
          {status.pro
            ? t("price.pro", { count: total, fixtures: n2 })
            : t("price.total", { count: total, fixtures: n2 })}
        </p>
        <p className="text-xs text-muted-foreground">
          {t(status.pro ? "price.allowance" : "price.balance", {
            count: status.pro ? status.left : status.balance,
          })}{" "}
          · {t("price.left", { count: status.leftToday })}
        </p>
        <p className="text-xs text-muted-foreground">{t("price.onDelivery")}</p>
        {short && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              openTopUp({
                placement: "puntpicks",
                use: "drafts",
                need: total - covered - status.balance,
              })
            }
          >
            {t("price.topUp")}
          </Button>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm"
          >
            {t(`error.${error}`)}
          </p>
        )}
        <Button
          type="button"
          className="h-12 w-full"
          disabled={busy || n2 === 0 || short}
          onClick={run}
        >
          {busy ? t("start.working") : t("start.run")}
        </Button>
        <p className="text-xs text-muted-foreground">{t("start.background")}</p>
      </aside>
    </section>
  );
}

function Review({ runId, onDone }: { runId: string; onDone: () => void }) {
  const { t } = useTranslation("puntpicks");
  const [drafts, setDrafts] = useState<PuntPicksDraft[] | null>(null);
  const [run, setRun] = useState<{
    status: PuntPicksRunView["status"];
    total: number;
    done: number;
    errorCode: PuntPicksError | null;
    charged: number;
    downgraded: number;
  } | null>(null);
  const { boards } = usePrices((drafts ?? []).map((d) => d.fixture.id));
  const oddsFor = (d: PuntPicksDraft) => priceOf(boards?.[d.fixture.id], "1X2", d.selection);
  const [errors, setErrors] = useState<Record<string, PuntPicksError>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  const load = useCallback(async () => {
    const res = await getPuntPicksRun({ data: { runId } });
    setDrafts(res.drafts);
    setRun({
      status: res.status,
      total: res.total,
      done: res.done,
      errorCode: res.errorCode,
      charged: res.charged,
      downgraded: res.downgraded,
    });
  }, [runId]);
  useEffect(() => {
    void load().catch(() => setDrafts([]));
  }, [load]);
  // Drafting happens in the background: check in every few seconds while it runs, and stop once it is done.
  const working = run?.status === "queued" || run?.status === "drafting";
  useEffect(() => {
    if (!working) return;
    const timer = window.setInterval(() => void load().catch(() => undefined), 5_000);
    return () => window.clearInterval(timer);
  }, [working, load]);

  const lockOne = async (
    d: PuntPicksDraft,
    method: "single" | "all" = "single",
  ): Promise<boolean> => {
    setBusy(d.id);
    try {
      const res = await lockPuntPick({ data: { draftId: d.id } });
      if (!res.ok) {
        trackEvent("puntpicks_lock_failed", { error_code: res.code });
        setErrors((e) => ({ ...e, [d.id]: res.code }));
        return false;
      }
      trackEvent("puntpicks_draft_locked", { method });
      setErrors((e) => {
        const { [d.id]: _gone, ...rest } = e;
        return rest;
      });
      window.dispatchEvent(new Event("puntr:pick-posted"));
      return true;
    } catch {
      setErrors((e) => ({ ...e, [d.id]: "unavailable" }));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const open = (drafts ?? []).filter((d) => d.status === "ready" && d.fixture.open);
  const lockable = open.every((d) => oddsFor(d) !== null);

  const lockAll = async () => {
    setConfirmAll(false);
    let done = 0;
    for (const d of open) if (await lockOne(d, "all")) done += 1;
    toast.success(t("review.lockedMany", { count: done }));
    await load();
  };

  return (
    <section className="space-y-4" aria-labelledby="pp-review">
      {" "}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="pp-review" className="text-lg">
          {t("review.title")}
        </h2>
        <Button variant="outline" size="sm" onClick={onDone}>
          {t("review.another")}
        </Button>
      </div>
      {working && (
        <div className="card-surface space-y-2 p-4" role="status" aria-live="polite">
          <p className="text-sm font-bold">{t("review.working.title")}</p>
          <p className="text-sm text-muted-foreground">{t("review.working.body")}</p>
          <p className="text-xs text-muted-foreground">
            {t("review.working.progress", { done: run?.done ?? 0, total: run?.total ?? 0 })}
          </p>
        </div>
      )}
      {run?.status === "failed" && (
        <p className="rounded-lg border border-destructive p-3 text-sm" role="alert">
          {t(`error.${run.errorCode ?? "unavailable"}`)}
        </p>
      )}
      {run?.status === "delivered" && (
        <p className="rounded-lg border border-border bg-muted p-3 text-sm">
          {t("review.charged", { count: run.charged })}
          {run.downgraded > 0 && ` ${t("review.downgraded", { count: run.downgraded })}`}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{t("review.note")}</p>
      {drafts === null && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
      {drafts?.map((d) => {
        const sel =
          d.selection === "home"
            ? d.fixture.home
            : d.selection === "away"
              ? d.fixture.away
              : t("review.draw");
        const f = d.facts;
        return (
          <article key={d.id} className="card-surface space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold">
                  {d.fixture.home} v {d.fixture.away}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {d.fixture.competition} · {formatDateTime(d.fixture.kickoffAt)}
                </p>
              </div>
              <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary">
                {t(`tier.${d.tier}.title`)}
              </span>
            </div>
            <p className="text-sm">
              <span className="font-bold">{t("review.draft")}:</span>{" "}
              {t("review.result", { team: sel })} ·{" "}
              {t("review.confidence", { count: d.confidence })}
            </p>
            <ConfidenceBar value={d.confidence} />
            <p className="text-sm text-muted-foreground">
              {t(`reasoning.${d.reasoningCode}`, {
                home: d.fixture.home,
                away: d.fixture.away,
                homeScored: f["homeScored"],
                homeConceded: f["homeConceded"],
                awayScored: f["awayScored"],
                awayConceded: f["awayConceded"],
                homePlayed: f["homePlayed"],
                awayPlayed: f["awayPlayed"],
              })}
            </p>
            {d.summary && <p className="rounded-lg bg-muted/60 p-3 text-sm">{d.summary}</p>}
            {d.sources.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {t("review.sources")}:{" "}
                {d.sources.map((s, i) => (
                  <span key={s.url}>
                    {i > 0 && ", "}
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="underline"
                    >
                      {s.domain ?? s.title}
                    </a>
                  </span>
                ))}
              </p>
            )}
            {d.status === "locked" && (
              <p className="text-sm font-bold text-primary">{t("review.locked")}</p>
            )}
            {d.status === "skipped" && (
              <p className="text-sm text-muted-foreground">{t("review.skipped")}</p>
            )}
            {d.status === "ready" && !d.fixture.open && (
              <p className="text-sm text-muted-foreground">{t("review.closed")}</p>
            )}
            {d.status === "ready" && d.fixture.open && (
              <div className="flex flex-wrap items-end gap-3 border-t border-border pt-3">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">
                    {t("review.oddsLabel")}
                  </p>
                  <p className="mt-1 font-display text-xl font-extrabold tnum">
                    {oddsFor(d) === null ? "–" : formatOdds(oddsFor(d)!)}
                  </p>
                </div>
                <Button
                  size="sm"
                  disabled={busy === d.id || oddsFor(d) === null}
                  onClick={async () => {
                    if (await lockOne(d)) {
                      toast.success(t("review.lockedOne"));
                      await load();
                    }
                  }}
                >
                  {t("review.lock")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy === d.id}
                  onClick={async () => {
                    trackEvent("puntpicks_draft_skipped");
                    await skipPuntPick({ data: { draftId: d.id } });
                    await load();
                  }}
                >
                  {t("review.skip")}
                </Button>
              </div>
            )}
            {errors[d.id] && (
              <p role="alert" className="text-sm text-destructive">
                {t(`error.${errors[d.id]}`)}
              </p>
            )}
          </article>
        );
      })}
      {open.length > 1 && (
        <div>
          <Button disabled={!lockable} onClick={() => setConfirmAll(true)}>
            {t("review.lockAll", { count: open.length })}
          </Button>
          {!lockable && (
            <p className="mt-2 text-xs text-muted-foreground">{t("review.lockAllHint")}</p>
          )}
        </div>
      )}
      <AlertDialog open={confirmAll} onOpenChange={setConfirmAll}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirm.title", { count: open.length })}</AlertDialogTitle>
            <AlertDialogDescription>{t("confirm.body")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("confirm.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={lockAll}>{t("confirm.go")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
