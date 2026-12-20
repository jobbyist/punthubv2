import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { CrowdSplit } from "@/components/crowd-split";
import { Blurred } from "@/components/intel/guest-gate";
import { IntelPanel } from "@/components/intel/intel-panel";
import type { PolymarketComparison } from "@/components/intel/polymarket-odds";
import { useSession } from "@/components/session";
import { AskPuntAi } from "@/components/match/ask-punt-ai";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { FormGuide } from "@/components/match/form-guide";
import { MatchWriteupCard } from "@/components/match/match-writeup";
import { KickoffPill } from "@/components/match/kickoff-pill";
import { TeamLogo } from "@/components/team-logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatDate, formatTime } from "@/lib/format";
import {
  fetchFinishedFor,
  headToHead,
  perMatch,
  type FinishedRow,
  type TeamForm,
} from "@/lib/match/form";
import { matchModel, type MatchModel } from "@/lib/match/model";
import type { PuntAiMatch } from "@/lib/punt-ai-events";
import { fetchPicksForFixture, type PickRow } from "@/lib/pick-data";

export function puntAiMatchOf(f: DrawerFixture): PuntAiMatch {
  return {
    id: f.id,
    home: f.home,
    away: f.away,
    competition: f.competition,
    kickoffAt: f.kickoff_at,
  };
}

export interface DrawerFixture {
  id: string;
  sport: string;
  competition: string;
  home: string;
  away: string;
  kickoff_at: string;
  status: string;
}

/**
 * Instant preview of a match's intelligence in a sheet (bottom on phones, right on larger screens), so members
 * scan many matches without leaving the list. Only Puntr's own recorded data: form, goals per game, head to head
 * and the community split. Model figures show to signed-in members for upcoming football matches.
 */
export function AnalyticsDrawer({
  fixture,
  open,
  onOpenChange,
  forms,
  rows,
}: {
  fixture: DrawerFixture;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  forms: Record<string, TeamForm>;
  rows: FinishedRow[];
}) {
  const { t } = useTranslation("matchcard");
  const mobile = useIsMobile();
  const [picks, setPicks] = useState<PickRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { isSignedIn } = useSession();
  const [model, setModel] = useState<MatchModel | null | undefined>(undefined);
  const [polymarketComparison, setPolymarketComparison] = useState<PolymarketComparison | null>(null);
  const [polymarketLoading, setPolymarketLoading] = useState(false);
  const modelled = fixture.sport === "soccer" && fixture.status === "scheduled";

  useEffect(() => {
    setModel(undefined);
    if (!open || !modelled || !isSignedIn) return;
    let live = true;
    fetchFinishedFor([fixture.home, fixture.away], 100)
      .then((r) => live && setModel(matchModel(r, fixture.home, fixture.away, fixture.kickoff_at)))
      .catch((e: unknown) => console.error("drawer model failed", e));
    return () => {
      live = false;
    };
  }, [open, modelled, isSignedIn, fixture.home, fixture.away, fixture.kickoff_at]);

  useEffect(() => {
    setPolymarketComparison(null);
    if (!open || !modelled) {
      setPolymarketLoading(false);
      return;
    }
    let live = true;
    setPolymarketLoading(true);
    fetch(`/api/polymarket/${encodeURIComponent(fixture.id)}`, {
      headers: { accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Polymarket comparison returned ${response.status}`);
        return (await response.json()) as PolymarketComparison;
      })
      .then((comparison) => {
        if (live) setPolymarketComparison(comparison);
      })
      .catch((error: unknown) => {
        console.warn("drawer Polymarket comparison unavailable", error);
        if (live) {
          setPolymarketComparison({
            status: "unavailable",
            outcomes: { home: null, draw: null, away: null },
          });
        }
      })
      .finally(() => live && setPolymarketLoading(false));
    return () => {
      live = false;
    };
  }, [open, modelled, fixture.id]);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setPicks(null);
    setFailed(false);
    fetchPicksForFixture(fixture.id)
      .then((p) => live && setPicks(p))
      .catch((e: unknown) => {
        console.error("drawer picks failed", e);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [open, fixture.id]);

  const home = forms[fixture.home];
  const away = forms[fixture.away];
  const h2h = headToHead(rows, fixture.home, fixture.away);
  const goalRows = [
    { team: fixture.home, form: home },
    { team: fixture.away, form: away },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={mobile ? "bottom" : "right"}
        className={
          mobile ? "max-h-[88dvh] overflow-y-auto p-0" : "w-full overflow-y-auto p-0 sm:max-w-md"
        }
      >
        <SheetHeader className="border-b border-border p-5 text-left">
          <div className="flex items-center justify-between gap-2 pr-8">
            <CompetitionBadge name={fixture.competition} />
            <KickoffPill
              kickoff={fixture.kickoff_at}
              status={fixture.status}
              fixtureId={fixture.id}
              home={fixture.home}
              away={fixture.away}
            />
          </div>
          <SheetTitle className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm">
            <span className="flex min-w-0 flex-col items-center gap-1.5 text-center">
              <TeamLogo team={fixture.home} sport={fixture.sport} size="lg" />
              <span className="line-clamp-2">{fixture.home}</span>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              {t("vs")}
            </span>
            <span className="flex min-w-0 flex-col items-center gap-1.5 text-center">
              <TeamLogo team={fixture.away} sport={fixture.sport} size="lg" />
              <span className="line-clamp-2">{fixture.away}</span>
            </span>
          </SheetTitle>
          <SheetDescription className="sr-only">
            {t("drawer.description", { home: fixture.home, away: fixture.away })}
          </SheetDescription>
          <p className="mt-2 text-center text-xs text-muted-foreground tnum">
            {t("drawer.kickoff")}: {formatDate(fixture.kickoff_at)} ·{" "}
            {formatTime(fixture.kickoff_at)}
          </p>
        </SheetHeader>

        <div className="space-y-6 p-5">
          <AskPuntAi match={puntAiMatchOf(fixture)} onAsk={() => onOpenChange(false)} />

          {open && fixture.sport === "soccer" && <MatchWriteupCard fixtureId={fixture.id} />}

          <section>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {t("drawer.formTitle")}
            </h3>
            <ul className="space-y-2">
              {goalRows.map(({ team, form }) => (
                <li key={team} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-sm font-semibold">{team}</span>
                  <FormGuide team={team} entries={form?.entries} align="end" size="md" />
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {t("drawer.goalsTitle")}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {goalRows.map(({ team, form }) => {
                const gf = form ? perMatch(form.scored, form.played) : null;
                const ga = form ? perMatch(form.conceded, form.played) : null;
                return (
                  <div key={team} className="border border-border p-3">
                    <p className="truncate text-xs font-semibold">{team}</p>
                    <dl className="mt-2 grid grid-cols-2 gap-1 text-center">
                      <div>
                        <dt className="text-[10px] text-muted-foreground">{t("drawer.scored")}</dt>
                        <dd className="font-display text-lg font-extrabold tnum">{gf ?? "–"}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] text-muted-foreground">
                          {t("drawer.conceded")}
                        </dt>
                        <dd className="font-display text-lg font-extrabold tnum">{ga ?? "–"}</dd>
                      </div>
                    </dl>
                  </div>
                );
              })}
            </div>
            {(!home || home.played < 3 || !away || away.played < 3) && (
              <p className="mt-2 text-[11px] text-muted-foreground">{t("drawer.notEnough")}</p>
            )}
          </section>

          <section>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {t("drawer.h2hTitle")}
            </h3>
            {h2h.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("drawer.h2hNone")}</p>
            ) : (
              <ul className="divide-y divide-border border border-border text-sm">
                {h2h.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="text-[11px] text-muted-foreground tnum">
                      {formatDate(r.kickoff_at)}
                    </span>
                    <span className="min-w-0 truncate text-right">
                      {r.home}{" "}
                      <b className="tnum">
                        {r.home_score}–{r.away_score}
                      </b>{" "}
                      {r.away}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {t("drawer.crowdTitle")}
            </h3>
            {failed ? (
              <p className="text-sm text-muted-foreground">{t("drawer.error")}</p>
            ) : picks === null ? (
              <div className="h-16 animate-pulse bg-muted" aria-label={t("drawer.loading")} />
            ) : picks.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("drawer.crowdNone")}</p>
            ) : (
              <CrowdSplit picks={picks} teams={{ home: fixture.home, away: fixture.away }} />
            )}
          </section>

          {modelled && (
            <section>
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {t("drawer.modelTitle")}
              </h3>
              <Blurred gated={!isSignedIn}>
                <IntelPanel
                  compact
                  model={model}
                  teams={{ home: fixture.home, away: fixture.away }}
                  competition={fixture.competition}
                  polymarketComparison={
                    polymarketLoading
                      ? {
                          status: "loading",
                          outcomes: { home: null, draw: null, away: null },
                        }
                      : polymarketComparison
                  }
                />
              </Blurred>
            </section>
          )}

          <p className="text-[11px] leading-snug text-muted-foreground">{t("drawer.source")}</p>

          <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-border bg-background p-4">
            <Button asChild className="flex-1">
              <Link to="/match/$fixtureId" params={{ fixtureId: fixture.id }}>
                {fixture.status === "scheduled" ? t("drawer.makePick") : t("drawer.openRoom")}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
