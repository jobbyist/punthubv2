import { createFileRoute, Link } from "@tanstack/react-router";
import "@/components/punt-feature-experience.css";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { AppShell, PageHeading } from "@/components/layout/app-shell";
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
import { headT } from "@/lib/i18n/head";
import { formatDateTime, odds as formatOdds } from "@/lib/format";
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

  return (
    <AppShell>
      <div className="puntpicks-experience">
      <div className="puntpicks-hero">
        <PageHeading title={t("title")} subtitle={t("lead")} eyebrow="PUNTR PICKS STUDIO" />
        <div className="puntpicks-hero-mark" aria-hidden="true">
          <span className="puntpicks-hero-orb" />
          <span className="puntpicks-hero-orb puntpicks-hero-orb-secondary" />
        </div>
      </div>
      <div className="mt-6 space-y-6">
        {status === null && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
        {status?.state === "signed_out" && (
          <div className="card-surface p-5">
            <p className="text-sm">{t("signIn")}</p>
            <Button asChild className="mt-3">
              <Link to="/join">{t("signInCta")}</Link>
            </Button>
          </div>
        )}
        {(status?.state === "off" || status?.state === "blocked") && (
          <p className="border border-border bg-muted p-4 text-sm">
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
        <section className="border-l-4 border-ink pl-4 text-sm text-muted-foreground">
          <h2 className="text-base text-foreground">{t("how.title")}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {(["lock", "data", "cost"] as const).map((k) => (
              <li key={k}>{t(`how.${k}`)}</li>
            ))}
          </ul>
        </section>
        <RgNotice variant="compact" />
      </div>
      </div>
    </AppShell>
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
  const [mode, setMode] = useState<PuntPicksMode>(initialFixture ? "selected" : (initialMode ?? "top5"));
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
  const short = !status.pro && status.balance < total;

  const toggle = (id: string) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < status.maxPerRun ? [...c, id] : c));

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
        if (res.code === "insufficient_credits") openTopUp({ placement: "puntpicks", need: Math.max(1, total - status.balance) });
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

  return (
    <section className="card-surface space-y-5 p-5" aria-labelledby="pp-start">      <h2 id="pp-start" className="text-lg">
        {t("start.title")}
      </h2>
      <div role="radiogroup" aria-label={t("start.modeLabel")} className="grid gap-2 sm:grid-cols-3">
        {(["selected", "top5", "surprise"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => setMode(m)}
            className={cn(
              "border p-3 text-left text-sm transition-colors",
              mode === m ? "border-primary bg-primary-soft" : "border-border hover:border-primary",
            )}
          >
            <span className="block font-bold">{t(`mode.${m}.title`)}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{t(`mode.${m}.body`)}</span>
          </button>
        ))}
      </div>

      {mode !== "surprise" && (
        <div role="radiogroup" aria-label={t("start.tierLabel")} className="grid gap-2 sm:grid-cols-2">
          {PUNTPICKS_TIERS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={tier === k}
              onClick={() => setTier(k)}
              className={cn(
                "border p-3 text-left text-sm transition-colors",
                tier === k ? "border-primary bg-primary-soft" : "border-border hover:border-primary",
              )}
            >
              <span className="block font-bold">
                {t(`tier.${k}.title`)} · {t("price.each", { count: status.prices[k] })}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{t(`tier.${k}.body`)}</span>
            </button>
          ))}
        </div>
      )}
      {mode === "surprise" && <p className="text-xs text-muted-foreground">{t("mode.surprise.note")}</p>}

      {mode === "selected" && (
        <fieldset>
          <legend className="text-sm font-bold">
            {t("start.pick", { max: status.maxPerRun })}
          </legend>
          {fixtures === null && <p className="mt-2 text-sm text-muted-foreground">{t("loading")}</p>}
          {fixtures?.length === 0 && <p className="mt-2 text-sm text-muted-foreground">{t("start.noFixtures")}</p>}
          <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
            {fixtures?.map((f) => (
              <li key={f.id}>
                <label className="flex cursor-pointer items-center gap-3 border border-border p-2 text-sm hover:border-primary">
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
        </fieldset>
      )}
      {mode === "surprise" && (
        <div>
          <Label htmlFor="pp-count">{t("start.howMany")}</Label>
          <Input
            id="pp-count"
            type="number"
            min={1}
            max={status.maxPerRun}
            value={count}
            onChange={(e) => setCount(Math.min(status.maxPerRun, Math.max(1, Number(e.target.value) || 1)))}
            className="mt-1 w-24"
          />
        </div>
      )}

      <div className="border-t border-border pt-4" aria-live="polite">
        <p className="text-sm font-bold">
          {status.pro ? t("price.pro", { count: n2 }) : t("price.total", { count: total, fixtures: n2 })}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("price.balance", { count: status.balance })} · {t("price.left", { count: status.leftToday })}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{t("price.onDelivery")}</p>
        {short && (
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => openTopUp({ placement: "puntpicks", need: total - status.balance })}>
            {t("price.topUp")}
          </Button>
        )}
        {error && (
          <p role="alert" className="mt-3 border border-destructive/40 bg-destructive/5 p-3 text-sm">
            {t(`error.${error}`)}
          </p>
        )}
        <Button type="button" className="mt-3" disabled={busy || n2 === 0 || short} onClick={run}>
          {busy ? t("start.working") : t("start.run")}
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">{t("start.background")}</p>
      </div>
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
  const [odds, setOdds] = useState<Record<string, string>>({});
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

  const lockOne = async (d: PuntPicksDraft, method: "single" | "all" = "single"): Promise<boolean> => {
    if (parseOdds(odds[d.id] ?? "") === null) {
      trackEvent("puntpicks_lock_failed", { error_code: "bad_odds" });
      setErrors((e) => ({ ...e, [d.id]: "bad_odds" }));
      return false;
    }
    setBusy(d.id);
    try {
      const res = await lockPuntPick({ data: { draftId: d.id, odds: odds[d.id] ?? "" } });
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
  const lockable = open.every((d) => parseOdds(odds[d.id] ?? "") !== null);

  const lockAll = async () => {
    setConfirmAll(false);
    let done = 0;
    for (const d of open) if (await lockOne(d, "all")) done += 1;
    toast.success(t("review.lockedMany", { count: done }));
    await load();
  };

  return (
    <section className="space-y-4" aria-labelledby="pp-review">      <div className="flex flex-wrap items-center justify-between gap-3">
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
        <p className="border border-destructive p-3 text-sm" role="alert">
          {t(`error.${run.errorCode ?? "unavailable"}`)}
        </p>
      )}
      {run?.status === "delivered" && (
        <p className="border border-border bg-muted p-3 text-sm">
          {t("review.charged", { count: run.charged })}
          {run.downgraded > 0 && ` ${t("review.downgraded", { count: run.downgraded })}`}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{t("review.note")}</p>
      {drafts === null && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
      {drafts?.map((d) => {
        const sel = d.selection === "home" ? d.fixture.home : d.selection === "away" ? d.fixture.away : t("review.draw");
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
              <span className="border border-primary/30 bg-primary-soft px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-primary">
                {t(`tier.${d.tier}.title`)}
              </span>
            </div>
            <p className="text-sm">
              <span className="font-bold">{t("review.draft")}:</span> {t("review.result", { team: sel })} ·{" "}
              {t("review.confidence", { count: d.confidence })}
            </p>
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
            {d.summary && <p className="border-l-2 border-border pl-3 text-sm">{d.summary}</p>}
            {d.sources.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {t("review.sources")}:{" "}
                {d.sources.map((s, i) => (
                  <span key={s.url}>
                    {i > 0 && ", "}
                    <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                      {s.domain ?? s.title}
                    </a>
                  </span>
                ))}
              </p>
            )}
            {d.status === "locked" && <p className="text-sm font-bold text-primary">{t("review.locked")}</p>}
            {d.status === "skipped" && <p className="text-sm text-muted-foreground">{t("review.skipped")}</p>}
            {d.status === "ready" && !d.fixture.open && <p className="text-sm text-muted-foreground">{t("review.closed")}</p>}
            {d.status === "ready" && d.fixture.open && (
              <div className="flex flex-wrap items-end gap-3 border-t border-border pt-3">
                <div>
                  <Label htmlFor={`odds-${d.id}`}>{t("review.oddsLabel")}</Label>
                  <Input
                    id={`odds-${d.id}`}
                    inputMode="decimal"
                    placeholder="2.10"
                    value={odds[d.id] ?? ""}
                    onChange={(e) => setOdds((o) => ({ ...o, [d.id]: e.target.value }))}
                    className="mt-1 w-28"
                  />
                  {odds[d.id] && parseOdds(odds[d.id] ?? "") !== null && (
                    <span className="sr-only">{formatOdds(parseOdds(odds[d.id] ?? "")!)}</span>
                  )}
                </div>
                <Button
                  size="sm"
                  disabled={busy === d.id}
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
          {!lockable && <p className="mt-2 text-xs text-muted-foreground">{t("review.lockAllHint")}</p>}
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