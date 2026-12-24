import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { CrowdSplit } from "@/components/crowd-split";
import { Blurred } from "@/components/intel/guest-gate";
import { IntelPanel } from "@/components/intel/intel-panel";
import { useSession } from "@/components/session";
import { AskPuntAi } from "@/components/match/ask-punt-ai";
import { CompetitionBadge } from "@/components/match/competition-badge";
import { FormGuide } from "@/components/match/form-guide";
import { MatchWriteupCard } from "@/components/match/match-writeup";
import { KickoffPill } from "@/components/match/kickoff-pill";
import { PickReach } from "@/components/match/pick-reach";
import { MatchPicker } from "@/components/picks/match-picker";
import { RgNotice } from "@/components/rg-notice";
import { TeamLogo } from "@/components/team-logo";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useNow } from "@/hooks/use-now";
import { formatDate, formatShortDay, formatTime } from "@/lib/format";
import { headToHead, perMatch, type FinishedRow, type TeamForm } from "@/lib/match/form";
import { getMatchModel } from "@/lib/pfie/match-model/functions";
import type { MatchModelV2 } from "@/lib/match/model-v2";
import type { PuntAiMatch } from "@/lib/punt-ai-events";
import { fetchPicksForFixture, type FixtureRow, type PickRow } from "@/lib/pick-data";
import { countdownTo, formatSpan } from "@/lib/picks";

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
 * A match without leaving the page: a bottom sheet on phones, a side panel on larger screens. The pick comes first,
 * then which leagues it counts in, PUNT AI, and what Puntr has recorded about both sides. Model figures show to
 * signed-in members for upcoming football matches.
 */
export function AnalyticsDrawer({
  fixture,
  open,
  onOpenChange,
  forms,
  rows,
  start = null,
}: {
  fixture: DrawerFixture;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  forms: Record<string, TeamForm>;
  rows: FinishedRow[];
  /** A result tapped on the card, already chosen when the drawer opens. */
  start?: "home" | "draw" | "away" | null;
}) {
  const { t } = useTranslation("matchcard");
  const mobile = useIsMobile();
  const now = useNow();
  const [picks, setPicks] = useState<PickRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { isSignedIn } = useSession();
  const [model, setModel] = useState<MatchModelV2 | null | undefined>(undefined);
  const modelled = fixture.sport === "soccer" && fixture.status === "scheduled";

  useEffect(() => {
    setModel(undefined);
    if (!open || !modelled || !isSignedIn) return;
    let live = true;
    getMatchModel({ data: { fixtureId: fixture.id } })
      .then((result) => live && setModel(result))
      .catch((e: unknown) => {
        console.error("drawer model failed", e);
        if (live) setModel(null);
      });
    return () => {
      live = false;
    };
  }, [open, modelled, isSignedIn, fixture.id]);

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

  const upcoming =
    fixture.status === "scheduled" && (!now || Date.parse(fixture.kickoff_at) > now.getTime());
  const left = now && upcoming ? countdownTo(fixture.kickoff_at, now) : null;
  const short = !home || home.played < 3 || !away || away.played < 3;
  const teams = { home: fixture.home, away: fixture.away };

  const title = (
    <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
      <DrawerSide team={fixture.home} sport={fixture.sport} />
      <span className="text-center text-[13px] font-normal text-pitch-muted">
        {left?.state === "open" ? (
          <>
            <span className="block font-display text-xl font-extrabold text-ink-foreground tnum">
              {formatSpan(left)}
            </span>
            {t("drawer.toLock")}
          </>
        ) : (
          t("versus")
        )}
      </span>
      <DrawerSide team={fixture.away} sport={fixture.sport} />
    </span>
  );
  const description = t("drawer.description", teams);

  const body = (
    <>
      <div className="stage px-3 pb-6 sm:px-5">
        {fixture.sport === "soccer" && open ? (
          <MatchPicker
            fixture={fixture as FixtureRow}
            start={start}
            bare
            onPosted={() => window.dispatchEvent(new Event("puntr:pick-posted"))}
          />
        ) : null}
      </div>
      <div className="space-y-4 bg-surface px-3 py-5 sm:px-5">
        {upcoming && open && <PickReach />}
        <AskPuntAi match={puntAiMatchOf(fixture)} onAsk={() => onOpenChange(false)} />

        <section className="rounded-2xl bg-card p-5">
          <h3 className="text-lg font-extrabold">{t("drawer.formTitle")}</h3>
          <ul className="mt-3 divide-y divide-border">
            {goalRows.map(({ team, form }) => {
              const gf = form ? perMatch(form.scored, form.played) : null;
              const ga = form ? perMatch(form.conceded, form.played) : null;
              return (
                <li key={team} className="py-3">
                  <span className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-base font-bold">{team}</span>
                    <FormGuide team={team} entries={form?.entries} align="end" size="md" />
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground tnum">
                    {gf && ga ? t("drawer.goalsLine", { gf, ga }) : t("form.none")}
                  </span>
                </li>
              );
            })}
          </ul>
          {short && <p className="text-[13px] text-muted-foreground">{t("drawer.notEnough")}</p>}
        </section>

        <section className="rounded-2xl bg-card p-5">
          <h3 className="text-lg font-extrabold">{t("drawer.h2hTitle")}</h3>
          {h2h.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{t("drawer.h2hNone")}</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {h2h.map((r) => (
                <li key={r.id} className="py-3">
                  <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-sm font-semibold">
                    <span className="truncate text-right">{r.home}</span>
                    <b className="rounded-lg bg-muted px-2.5 py-1 font-display text-base font-extrabold tnum">
                      {r.home_score}-{r.away_score}
                    </b>
                    <span className="truncate">{r.away}</span>
                  </span>
                  <span className="mt-1 block text-center text-[13px] text-muted-foreground tnum">
                    {formatDate(r.kickoff_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {failed ? (
          <p className="text-sm text-muted-foreground">{t("drawer.error")}</p>
        ) : picks === null ? (
          <div
            className="h-24 animate-pulse rounded-2xl bg-muted"
            aria-label={t("drawer.loading")}
          />
        ) : (
          <CrowdSplit picks={picks} teams={teams} />
        )}

        {open && fixture.sport === "soccer" && <MatchWriteupCard fixtureId={fixture.id} />}

        {modelled && (
          <details className="group rounded-2xl bg-card px-5">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 text-lg font-extrabold [&::-webkit-details-marker]:hidden">
              {t("drawer.modelTitle")}
              <ChevronDown
                className="size-5 transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <div className="pb-5">
              <Blurred gated={!isSignedIn}>
                <IntelPanel compact model={model} teams={teams} />
              </Blurred>
            </div>
          </details>
        )}

        <p className="px-1 text-[13px] leading-snug text-muted-foreground">{t("drawer.source")}</p>
        <Button asChild variant="outline" className="h-13 w-full">
          <Link
            to="/match/$fixtureId"
            params={{ fixtureId: fixture.id }}
            onClick={() => onOpenChange(false)}
          >
            {t("drawer.openRoom")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>
        <RgNotice variant="compact" />
      </div>
    </>
  );

  const top = (
    <div className="mb-5 flex items-center justify-between gap-3 text-sm text-pitch-muted">
      <CompetitionBadge name={fixture.competition} />
      {upcoming ? (
        <span className="shrink-0 tnum">
          {formatShortDay(fixture.kickoff_at)}, {formatTime(fixture.kickoff_at)}
        </span>
      ) : (
        <KickoffPill
          kickoff={fixture.kickoff_at}
          status={fixture.status}
          fixtureId={fixture.id}
          home={fixture.home}
          away={fixture.away}
        />
      )}
    </div>
  );

  if (mobile)
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="stage z-[60] max-h-[94dvh] border-0 bg-pitch">
          <div className="overflow-y-auto overscroll-contain">
            <div className="px-5 pb-5 pt-4">
              {top}
              <DrawerTitle asChild>
                <h2>{title}</h2>
              </DrawerTitle>
              <DrawerDescription className="sr-only">{description}</DrawerDescription>
            </div>
            {body}
          </div>
        </DrawerContent>
      </Drawer>
    );
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto border-0 bg-surface p-0 sm:max-w-lg"
      >
        <SheetHeader className="stage space-y-0 px-6 pb-6 pt-14 text-left">
          {top}
          <SheetTitle asChild>
            <h2>{title}</h2>
          </SheetTitle>
          <SheetDescription className="sr-only">{description}</SheetDescription>
        </SheetHeader>
        {body}
      </SheetContent>
    </Sheet>
  );
}

function DrawerSide({ team, sport }: { team: string; sport: string }) {
  return (
    <span className="flex min-w-0 flex-col items-center gap-2 text-center">
      <TeamLogo team={team} sport={sport} size="lg" className="size-16 p-1.5" />
      <span className="line-clamp-2 text-base font-bold leading-tight text-ink-foreground">
        {team}
      </span>
    </span>
  );
}
