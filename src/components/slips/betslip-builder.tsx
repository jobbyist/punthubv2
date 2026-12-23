import { Link } from "@tanstack/react-router";
import { Loader2, X, ListChecks } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { AdSlot } from "@/components/ads/ad-units";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useAsync } from "@/hooks/use-async";
import { trackEvent } from "@/lib/analytics";
import { fetchUpcomingFixtures, type UpcomingFixture } from "@/lib/fixtures";
import { formatDate, formatTime } from "@/lib/format";
import { BUILDER, type BuilderLeg, type SlipAnalysis } from "@/lib/slips/builder";
import { analyseSlip } from "@/lib/slips/builder.functions";
import { SELECTIONS, type SlipMarket } from "@/lib/slips/parse";
import { openTopUp } from "@/lib/topup";
import { cn } from "@/lib/utils";

const MARKETS: SlipMarket[] = ["1X2", "OU25", "BTTS", "DC"];

export function BetslipBuilder() {
  const { t } = useTranslation("slips");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <ListChecks className="size-4" aria-hidden="true" /> {t("builder.open")}
      </Button>
      <BuilderDrawer open={open} onOpenChange={setOpen} />
    </>
  );
}

/** The builder in a bottom sheet. `fixtureId` puts that match first, already expanded. */
export function BuilderDrawer({
  open,
  onOpenChange,
  fixtureId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fixtureId?: string | undefined;
}) {
  const { t } = useTranslation("slips");
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-h-[92dvh] w-full max-w-3xl">
        <div className="mx-auto w-full max-w-2xl overflow-y-auto px-4 pb-8">
          <DrawerHeader className="px-0">
            <DrawerTitle>{t("builder.title")}</DrawerTitle>
            <DrawerDescription>{t("builder.lead")}</DrawerDescription>
          </DrawerHeader>
          <Builder fixtureId={fixtureId} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function Builder({ fixtureId }: { fixtureId?: string | undefined }) {
  const { t } = useTranslation("slips");
  const { user } = useSession();
  const list = useAsync(() => fetchUpcomingFixtures({ sport: "soccer", days: 10, limit: 80 }), []);
  const [legs, setLegs] = useState<BuilderLeg[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<SlipAnalysis | null>(null);
  const fixtures = (list.data ?? [])
    .filter((f) => f.status === "scheduled" && Date.parse(f.kickoff_at) > Date.now())
    .sort((a, b) => Number(b.id === fixtureId) - Number(a.id === fixtureId));
  const name = (id: string) => {
    const f = fixtures.find((x) => x.id === id);
    return f ? `${f.home} v ${f.away}` : "";
  };
  const label = (l: BuilderLeg) => `${t(`markets.${l.market}`)}: ${t(`selections.${l.selection}`)}`;

  function pick(f: UpcomingFixture, market: SlipMarket, selection: string) {
    setAnalysis(null);
    setError(null);
    setLegs((all) => {
      const rest = all.filter((l) => l.fixtureId !== f.id);
      const same = all.some(
        (l) => l.fixtureId === f.id && l.market === market && l.selection === selection,
      );
      if (same) return rest;
      if (rest.length >= BUILDER.maxLegs) return all;
      return [...rest, { fixtureId: f.id, market, selection }];
    });
  }

  async function analyse() {
    setBusy(true);
    setError(null);
    try {
      const r = await analyseSlip({ data: { legs } });
      trackEvent("builder_analysis", { outcome: r.ok ? "ok" : r.error, legs: legs.length });
      if (r.ok) setAnalysis(r.analysis);
      else {
        setError(r.error);
        if (r.error === "upgrade_required")
          openTopUp({ placement: "betslip_builder", need: BUILDER.credits });
      }
    } catch (e) {
      console.error("slip analysis failed", e);
      setError("unavailable");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {list.loading && <p className="text-sm text-muted-foreground">{t("builder.loading")}</p>}
      {!list.loading && !fixtures.length && (
        <p className="text-sm text-muted-foreground">{t("builder.noFixtures")}</p>
      )}
      <ul className="max-h-72 divide-y divide-border overflow-y-auto border border-border">
        {fixtures.map((f) => (
          <li key={f.id}>
            <details open={f.id === fixtureId}>
              <summary className="cursor-pointer p-3 text-sm">
                <span className="font-semibold">
                  {f.home} v {f.away}
                </span>
                <span className="block text-xs text-muted-foreground tnum">
                  {f.competition} · {formatDate(f.kickoff_at)} {formatTime(f.kickoff_at)}
                </span>
              </summary>
              <div className="space-y-2 px-3 pb-3">
                {MARKETS.map((m) => (
                  <div key={m} className="flex flex-wrap items-center gap-2">
                    <span className="w-full text-xs text-muted-foreground">
                      {t(`markets.${m}`)}
                    </span>
                    {SELECTIONS[m].map((s) => {
                      const on = legs.some(
                        (l) => l.fixtureId === f.id && l.market === m && l.selection === s,
                      );
                      return (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={on}
                          onClick={() => pick(f, m, s)}
                          className={cn(
                            "border px-3 py-1.5 text-xs font-semibold",
                            on ? "border-primary bg-primary-soft text-primary" : "border-border",
                          )}
                        >
                          {t(`selections.${s}`)}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </details>
          </li>
        ))}
      </ul>

      <section aria-labelledby="builder-slip">
        <h3 id="builder-slip" className="font-display text-base font-bold tnum">
          {t("builder.slip", { count: legs.length, max: BUILDER.maxLegs })}
        </h3>
        <ul className="mt-2 space-y-1.5">
          {legs.map((l) => (
            <li
              key={l.fixtureId}
              className="flex items-center justify-between gap-2 border border-border p-2 text-sm"
            >
              <span>
                <span className="font-semibold">{name(l.fixtureId)}</span>
                <span className="block text-xs text-muted-foreground">{label(l)}</span>
              </span>
              <button
                type="button"
                aria-label={t("builder.remove", { match: name(l.fixtureId) })}
                onClick={() => {
                  setAnalysis(null);
                  setLegs((all) => all.filter((x) => x.fixtureId !== l.fixtureId));
                }}
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {user ? (
        <Button className="w-full" disabled={!legs.length || busy} onClick={() => void analyse()}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {busy ? t("builder.working") : t("builder.analyse")}
        </Button>
      ) : (
        <Button asChild className="w-full">
          <Link to="/auth">{t("builder.signIn")}</Link>
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        {t("builder.cost", {
          cost: BUILDER.credits,
          day: BUILDER.proPerDay,
          month: BUILDER.proPerMonth,
          payg: BUILDER.paygPerDay,
        })}
      </p>
      {error && (
        <p role="alert" className="rounded-2xl border border-border bg-muted p-3 text-sm">
          {t(`builder.errors.${error}`, { cost: BUILDER.credits })}
        </p>
      )}

      {analysis && (
        <section aria-live="polite" className="space-y-3 border border-border p-4 text-sm">
          <h3 className="font-display text-base font-bold">{t("builder.result")}</h3>
          <p>{analysis.summary}</p>
          <ul className="space-y-2">
            {analysis.legs.map((r) => {
              const l = legs.find((x) => x.fixtureId === r.fixtureId);
              return (
                <li key={r.fixtureId} className="border-l-2 border-primary pl-3">
                  <p className="font-semibold">
                    {name(r.fixtureId)}
                    {l && <span className="font-normal text-muted-foreground"> · {label(l)}</span>}
                  </p>
                  <p className="text-xs font-semibold text-primary">
                    {t(`builder.confidence.${r.confidence}`)}
                  </p>
                  <p>{r.note}</p>
                </li>
              );
            })}
          </ul>
          <h4 className="font-bold">{t("builder.correlation")}</h4>
          <p>{analysis.correlation}</p>
          {!!analysis.risks.length && (
            <>
              <h4 className="font-bold">{t("builder.risks")}</h4>
              <ul className="list-disc pl-5">
                {analysis.risks.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </>
          )}
          <h4 className="font-bold">{t("builder.sources")}</h4>
          <ol className="list-decimal pl-5">
            {analysis.sources.map((s) => (
              <li key={s.url}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-primary hover:underline"
                >
                  {s.title}
                </a>{" "}
                <span className="text-muted-foreground">({s.domain})</span>
              </li>
            ))}
          </ol>
          <p className="text-xs text-muted-foreground">{t("builder.disclaimer")}</p>
        </section>
      )}
      <AdSlot placement="betslip-builder" format="banner" />
      <RgNotice variant="compact" />
    </div>
  );
}
