import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  FeatureHero,
  featureHeroPrimary,
  featureHeroSecondary,
} from "@/components/feature/feature-hero";
import { MarketMovesLogo } from "@/components/feature/feature-logo";
import { AppShell } from "@/components/layout/app-shell";
import { MoveAlertsDrawer } from "@/components/market/alerts-drawer";
import { MoveCard } from "@/components/market/move-card";
import { MoveChart } from "@/components/market/move-chart";
import { MarketSource, Notes, OpeningSoon, Panel, PanelSkeleton } from "@/components/market/parts";
import { FilterChips } from "@/components/match/filter-chips";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { useNow } from "@/hooks/use-now";
import { trackEvent } from "@/lib/analytics";
import { headT } from "@/lib/i18n/head";
import { fetchAlerts, fetchMoves, marketOpenToAll, useMarketAccess } from "@/lib/market/api";
import { listMoves, MOVE_FROM, type MatchMoves, type MoveWindow } from "@/lib/market/moves";
import { useTeamFollows } from "@/lib/teams/follows";

const ALL = "@all";
const MINE = "@mine";

export const Route = createFileRoute("/market-moves")({
  validateSearch: (s: Record<string, unknown>): { alerts?: true } =>
    s["alerts"] === true || s["alerts"] === "true" ? { alerts: true } : {},
  loader: async () => ({ everyone: await marketOpenToAll("market_moves") }),
  head: ({ match, loaderData }) => {
    const t = headT(match.context.locale, "market");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/market-moves" }],
      meta: [
        { title: t("moves.meta.title") },
        { name: "description", content: t("moves.meta.description") },
        { property: "og:title", content: t("moves.meta.title") },
        { property: "og:description", content: t("moves.meta.description") },
        { property: "og:url", content: "https://puntr.co.za/market-moves" },
        ...(loaderData?.everyone ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: MarketMovesPage,
});

function MarketMovesPage() {
  const { t } = useTranslation("market");
  const access = useMarketAccess();
  const open = access?.open.includes("market_moves") ?? false;
  const { data, failed } = useAsync(
    () => (open ? fetchMoves(access) : Promise.resolve(undefined)),
    [open],
  );
  const now = useNow(60_000)?.getTime() ?? null;
  const top = data && now ? listMoves(data, "open", now)[0] : undefined;

  return (
    <AppShell>
      <FeatureHero
        logo={<MarketMovesLogo onInk className="text-2xl sm:text-[26px]" />}
        title={t("moves.hero.title")}
        lead={t("moves.hero.body")}
        actions={open ? <HeroActions /> : undefined}
        aside={top && now ? <MoveChart move={top} now={now} /> : undefined}
      />
      {access && !open ? (
        <OpeningSoon />
      ) : failed ? (
        <EmptyState art="radar" title={t("error")} />
      ) : !data || !now ? (
        <div className="grid gap-4 md:grid-cols-2">
          <PanelSkeleton className="h-96" />
          <PanelSkeleton className="h-96" />
        </div>
      ) : (
        <Moves matches={data} now={now} />
      )}
      <MarketSource className="mt-8">{t("moves.foot")}</MarketSource>
      <RgNotice variant="compact" className="mt-6 text-center" />
    </AppShell>
  );
}

function HeroActions() {
  const { t } = useTranslation("market");
  const { user } = useSession();
  const navigate = useNavigate({ from: "/market-moves" });
  const { alerts } = Route.useSearch();
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!user) return;
    let live = true;
    void fetchAlerts()
      .then((c) => live && setOn(c?.enabled ?? false))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [user?.id]);
  const show = (next: boolean) =>
    void navigate({ search: next ? { alerts: true } : {}, replace: true, resetScroll: false });
  return (
    <>
      {user ? (
        <button type="button" className={featureHeroPrimary} onClick={() => show(true)}>
          <BellRing className="size-5" aria-hidden />
          {t(on ? "moves.hero.alertsOn" : "moves.hero.alerts")}
        </button>
      ) : (
        <Link to="/join" className={featureHeroPrimary}>
          <BellRing className="size-5" aria-hidden />
          {t("moves.hero.alerts")}
        </Link>
      )}
      <a href="#how-to-read" className={featureHeroSecondary}>
        {t("moves.hero.read")}
      </a>
      {user && <MoveAlertsDrawer open={alerts === true} onOpenChange={show} onSaved={setOn} />}
    </>
  );
}

function Moves({ matches, now }: { matches: MatchMoves[]; now: number }) {
  const { t } = useTranslation("market");
  const { user } = useSession();
  const { follows } = useTeamFollows();
  const [which, setWhich] = useState(ALL);
  const [window, setWindow] = useState<MoveWindow>("open");

  const mine = new Set(
    follows.filter((f) => f.sport === "soccer").map((f) => f.teamName.trim().toLowerCase()),
  );
  const isMine = (m: MatchMoves) =>
    mine.has(m.home.trim().toLowerCase()) || mine.has(m.away.trim().toLowerCase());
  const leagues = [...new Set(matches.map((m) => m.competition))].sort();
  const shown = listMoves(
    matches.filter((m) =>
      which === ALL ? true : which === MINE ? isMine(m) : m.competition === which,
    ),
    window,
    now,
  );
  const quiet =
    which === MINE
      ? "moves.quiet.mine"
      : which !== ALL
        ? "moves.quiet.league"
        : window === "day"
          ? "moves.quiet.day"
          : "moves.quiet.open";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        <FilterChips
          id="moves-which"
          label={t("moves.filter.label")}
          chips={[
            { key: ALL, label: t("moves.filter.all") },
            ...(mine.size > 0 ? [{ key: MINE, label: t("moves.filter.mine") }] : []),
            ...(leagues.length > 1 ? leagues.map((l) => ({ key: l, label: l })) : []),
          ]}
          active={which}
          onSelect={setWhich}
        />
        <FilterChips
          id="moves-window"
          label={t("moves.filter.window")}
          className="shrink-0 sm:flex-nowrap"
          chips={[
            { key: "open", label: t("moves.filter.open") },
            { key: "day", label: t("moves.filter.day") },
          ]}
          active={window}
          onSelect={(k) => {
            setWindow(k as MoveWindow);
            trackEvent("market_moves_window", { what: k });
          }}
        />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        {shown.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2" aria-live="polite">
            {shown.map((m) => (
              <MoveCard key={m.match.id} move={m} />
            ))}
          </div>
        ) : (
          <EmptyState
            art="radar"
            title={t("moves.quiet.title")}
            body={
              <>
                {t(quiet, { points: MOVE_FROM })}
                {matches.length > 0 && (
                  <span className="mt-1.5 block">
                    {t("moves.quiet.watching", { count: matches.length })}
                  </span>
                )}
              </>
            }
            action={
              <Button asChild>
                <Link to="/fixtures">{t("moves.quiet.fixtures")}</Link>
              </Button>
            }
          />
        )}
        <aside className="grid gap-5 md:grid-cols-2 lg:grid-cols-1">
          <Panel title={t("moves.quiet.told")}>
            <p className="text-[15px] text-muted-foreground">{t("moves.quiet.toldBody")}</p>
            <Button asChild variant="outline" className="w-full">
              {user ? (
                <Link to="/market-moves" search={{ alerts: true }} resetScroll={false} replace>
                  <BellRing aria-hidden /> {t("moves.hero.alerts")}
                </Link>
              ) : (
                <Link to="/join">
                  <BellRing aria-hidden /> {t("moves.hero.alerts")}
                </Link>
              )}
            </Button>
          </Panel>
          <Panel title={t("moves.how.title")} id="how-to-read">
            <Notes
              items={[
                [t("moves.how.numberTitle"), t("moves.how.number")],
                [t("moves.how.moveTitle"), t("moves.how.move")],
                [t("moves.how.notTitle"), t("moves.how.not")],
              ]}
            />
          </Panel>
        </aside>
      </div>
    </div>
  );
}
