import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { EmptyState } from "@/components/empty-state";
import { FeatureHero, featureHeroPrimary } from "@/components/feature/feature-hero";
import { BeatTheMarketLogo } from "@/components/feature/feature-logo";
import { AppShell } from "@/components/layout/app-shell";
import { BeatBoard } from "@/components/market/beat-board";
import { MarketSource, Notes, OpeningSoon, Panel, PanelSkeleton } from "@/components/market/parts";
import { ExamplePanel, RecordPanel } from "@/components/market/record-panel";
import { SharePicture } from "@/components/market/share-picture";
import { FilterChips } from "@/components/match/filter-chips";
import { ProBadge } from "@/components/pro-badge";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { headT } from "@/lib/i18n/head";
import {
  fetchMyCalls,
  marketOpenToAll,
  useMarketAccess,
  type Call,
  type MyCalls,
} from "@/lib/market/api";
import { callResult, record, signedAverage, signedPoints } from "@/lib/market/beat";
import { selectionLabel } from "@/lib/pick-labels";
import { cn } from "@/lib/utils";

const TABS = ["members", "ai", "mine"] as const;
type Tab = (typeof TABS)[number];
const MIN_CALLS = 5;

export const Route = createFileRoute("/beat-the-market")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } =>
    (TABS as readonly unknown[]).includes(s["tab"]) ? { tab: s["tab"] as Tab } : {},
  loader: async () => ({ everyone: await marketOpenToAll("beat_market") }),
  head: ({ match, loaderData }) => {
    const t = headT(match.context.locale, "market");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/beat-the-market" }],
      meta: [
        { title: t("beat.meta.title") },
        { name: "description", content: t("beat.meta.description") },
        { property: "og:title", content: t("beat.meta.title") },
        { property: "og:description", content: t("beat.meta.description") },
        { property: "og:url", content: "https://puntr.co.za/beat-the-market" },
        ...(loaderData?.everyone ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: BeatTheMarketPage,
});

function BeatTheMarketPage() {
  const { t } = useTranslation("market");
  const { user } = useSession();
  const access = useMarketAccess();
  const open = access?.open.includes("beat_market") ?? false;
  const { data: mine, failed } = useAsync(
    () => (open && user ? fetchMyCalls() : Promise.resolve(null)),
    [open, user?.id],
  );
  const calls = mine?.latest ?? [];

  return (
    <AppShell showAffiliateBanner={false}>
      <FeatureHero
        logo={<BeatTheMarketLogo onInk className="text-2xl sm:text-[26px]" />}
        title={t("beat.hero.title")}
        lead={t("beat.hero.body")}
        actions={
          open ? (
            <>
              <Link to={user ? "/market-moves" : "/join"} className={featureHeroPrimary}>
                {t(user ? "beat.hero.pick" : "beat.hero.join")}
              </Link>
              {calls.length > 0 && <ShareRecord calls={calls} />}
            </>
          ) : undefined
        }
        aside={calls.length > 0 ? <RecordPanel calls={calls} /> : <ExamplePanel />}
      />
      {access && !open ? (
        <OpeningSoon />
      ) : !access ? (
        <PanelSkeleton />
      ) : (
        <div className="space-y-5">
          {user ? (
            <Boards userId={user.id} mine={mine ?? null} failed={failed} />
          ) : (
            <Panel>
              <p className="text-[15px]">{t("beat.board.signIn")}</p>
              <Button asChild>
                <Link to="/join">{t("beat.hero.join")}</Link>
              </Button>
            </Panel>
          )}
          <Panel title={t("beat.how.title")}>
            <Notes
              className="md:grid-cols-3 md:gap-8"
              items={[
                [t("beat.how.countTitle"), t("beat.how.count")],
                [t("beat.how.boardTitle"), t("beat.how.board", { count: MIN_CALLS })],
                [t("beat.how.changesTitle"), t("beat.how.changes")],
              ]}
            />
          </Panel>
        </div>
      )}
      <MarketSource className="mt-8">{t("beat.foot")}</MarketSource>
      <RgNotice variant="compact" className="mt-6 text-center" />
    </AppShell>
  );
}

function ShareRecord({ calls }: { calls: Call[] }) {
  const { t } = useTranslation("market");
  return (
    <SharePicture
      label={t("beat.hero.share")}
      text={t("beat.share.text")}
      fileName="puntr-beat-the-market"
      feature="beat_market"
      build={() => {
        const r = record(calls);
        return {
          kind: "bars",
          logo: ["Beat the ", "market"],
          title: t("beat.share.title", { ahead: r.ahead, total: r.points.length }),
          sub: t("beat.share.average", { average: signedAverage(r.average) }),
          points: r.points,
          labels: r.points.map(signedPoints),
          prices: t("shareCard.prices"),
          legal: t("shareCard.legal"),
        };
      }}
    />
  );
}

function Boards({
  userId,
  mine,
  failed,
}: {
  userId: string;
  mine: MyCalls | null;
  failed: boolean;
}) {
  const { t } = useTranslation("market");
  const navigate = useNavigate({ from: "/beat-the-market" });
  const { tab = "members" } = Route.useSearch();
  return (
    <>
      <FilterChips
        id="beat-tabs"
        label={t("beat.tabs.label")}
        chips={TABS.map((k) => ({ key: k, label: t(`beat.tabs.${k}`) }))}
        active={tab}
        onSelect={(k) =>
          void navigate({ search: { tab: k as Tab }, replace: true, resetScroll: false })
        }
      />
      {tab === "mine" ? (
        failed ? (
          <EmptyState art="podium" title={t("error")} />
        ) : !mine ? (
          <PanelSkeleton />
        ) : mine.latest.length === 0 ? (
          <EmptyState
            art="podium"
            title={t("beat.mine.empty")}
            body={t("beat.mine.emptyBody")}
            action={
              <Button asChild>
                <Link to="/market-moves">{t("beat.hero.pick")}</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <Latest calls={mine.latest} />
            <Breakdown mine={mine} />
          </div>
        )
      ) : (
        <BeatBoard key={tab} kind={tab} userId={userId} />
      )}
    </>
  );
}

function Latest({ calls }: { calls: Call[] }) {
  const { t } = useTranslation("market");
  const { t: tm } = useTranslation("match");
  return (
    <Panel title={t("beat.mine.title")}>
      <ul>
        {calls.map((c) => (
          <li key={c.prediction_id} className="border-t border-border first:border-t-0">
            <Link
              to="/match/$fixtureId"
              params={{ fixtureId: c.fixture_id }}
              className="flex items-start justify-between gap-3 py-3.5"
            >
              <span className="min-w-0 space-y-0.5">
                <span className="block text-[15px] font-semibold leading-snug">
                  {t("beat.mine.pickLine", {
                    market: tm(`market.${c.market}`),
                    pick: selectionLabel(tm, { ...c, line: null }, c),
                  })}
                </span>
                <span className="block text-[13px] text-muted-foreground">
                  {c.home} v {c.away}
                </span>
                <span className="block text-sm text-muted-foreground tnum">
                  {t("beat.mine.line", { was: Math.round(c.was), now: Math.round(c.now) })}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-xl px-2.5 py-1 text-[13px] font-bold tnum",
                  callResult(c.points) === "ahead" ? "bg-mint text-mint-ink" : "bg-muted",
                )}
              >
                {signedPoints(c.points)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Breakdown({ mine }: { mine: MyCalls }) {
  const { t } = useTranslation("market");
  return (
    <Panel title={t("beat.breakdown.title")} action={mine.allowed ? undefined : <ProBadge />}>
      {!mine.allowed ? (
        <>
          <p className="text-[15px] text-muted-foreground">{t("beat.breakdown.pro")}</p>
          <Button asChild variant="outline" className="w-full">
            <Link to="/pricing">{t("moves.alerts.seePro")}</Link>
          </Button>
        </>
      ) : (
        <>
          <ul>
            {(mine.breakdown ?? []).map((b) => (
              <li
                key={`${b.kind}:${b.key}`}
                className="flex min-h-12 items-center justify-between gap-3 border-t border-border py-2 text-[15px] first:border-t-0"
              >
                <span className="min-w-0">
                  {b.kind === "league"
                    ? b.key
                    : t(b.key === "early" ? "beat.breakdown.early" : "beat.breakdown.late")}
                  <span className="block text-[13px] text-muted-foreground tnum">
                    {t("beat.breakdown.calls", { count: b.calls })}
                  </span>
                </span>
                <span className="font-display font-extrabold tnum">{signedAverage(b.average)}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{t("beat.breakdown.period")}</p>
        </>
      )}
    </Panel>
  );
}
