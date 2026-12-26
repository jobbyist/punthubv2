import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { EmptyState } from "@/components/empty-state";
import { FeatureHero, featureHeroPrimary } from "@/components/feature/feature-hero";
import { PuntrVMarketLogo } from "@/components/feature/feature-logo";
import { AppShell } from "@/components/layout/app-shell";
import { Notes, OpeningSoon, Panel, PanelSkeleton } from "@/components/market/parts";
import { SharePicture } from "@/components/market/share-picture";
import { WeekDots } from "@/components/market/week-dots";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { formatDayMonth } from "@/lib/format";
import { headT } from "@/lib/i18n/head";
import {
  fetchMyWeek,
  fetchWeek,
  marketOpenToAll,
  useMarketAccess,
  type WeekPage,
} from "@/lib/market/api";
import {
  disagreements,
  SIDES_OF_THE_WEEK,
  teamOf,
  wasRight,
  weekWinner,
  type Caller,
  type Week,
  type WeekMatch,
} from "@/lib/market/week";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/puntr-v-the-market")({
  validateSearch: (s: Record<string, unknown>): { week?: string } =>
    typeof s["week"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s["week"])
      ? { week: s["week"] }
      : {},
  loader: async () => ({ everyone: await marketOpenToAll("market_week") }),
  head: ({ match, loaderData }) => {
    const t = headT(match.context.locale, "market");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/puntr-v-the-market" }],
      meta: [
        { title: t("week.meta.title") },
        { name: "description", content: t("week.meta.description") },
        { property: "og:title", content: t("week.meta.title") },
        { property: "og:description", content: t("week.meta.description") },
        { property: "og:url", content: "https://puntr.co.za/puntr-v-the-market" },
        ...(loaderData?.everyone ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: PuntrVMarketPage,
});

/** A calendar day from the database as "29 December", the same in every time zone. */
const day = (d: string) => formatDayMonth(`${d}T12:00:00+02:00`, "long");

function PuntrVMarketPage() {
  const { t } = useTranslation("market");
  const { week: start } = Route.useSearch();
  const access = useMarketAccess();
  const open = access?.open.includes("market_week") ?? false;
  const { data, failed } = useAsync(
    () => (open ? fetchWeek(access, start) : Promise.resolve(undefined)),
    [open, start],
  );
  const running = !data?.week && data?.so_far && data.so_far.matches > 0 ? data.so_far : null;
  const week = data?.week ?? running;
  const span = week && { from: day(week.start), to: day(week.end) };

  return (
    <AppShell showAffiliateBanner={false}>
      <FeatureHero
        logo={<PuntrVMarketLogo onInk className="text-2xl sm:text-[26px]" />}
        title={t(`week.hero.${data?.week ? weekWinner(data.week) : running ? "running" : "start"}`)}
        lead={
          week && span ? (
            <>
              {data?.week
                ? t("week.hero.period", { ...span, number: data.number })
                : t("week.hero.periodPlain", span)}{" "}
              {t("week.hero.body", { count: week.matches })}
            </>
          ) : (
            t("week.hero.startBody")
          )
        }
        badge={access?.sponsor ? <Sponsor name={access.sponsor} /> : undefined}
        actions={
          data?.week ? (
            <>
              {data.article && (
                <Link
                  to="/newsroom/$slug"
                  params={{ slug: data.article }}
                  className={featureHeroPrimary}
                >
                  {t("week.hero.story")}
                </Link>
              )}
              <ShareWeek week={data.week} />
            </>
          ) : undefined
        }
        aside={week ? <WeekDots week={week} /> : undefined}
      />
      {access && !open ? (
        <OpeningSoon />
      ) : failed ? (
        <EmptyState art="scoreboard" title={t("error")} />
      ) : !data ? (
        <PanelSkeleton />
      ) : (
        <Body data={data} week={week} />
      )}
      <p className="mt-8 text-center text-[13px] text-muted-foreground">{t("week.foot")}</p>
      <RgNotice variant="compact" className="mt-6 text-center" />
    </AppShell>
  );
}

function Sponsor({ name }: { name: string }) {
  const { t } = useTranslation("market");
  return (
    <span className="inline-flex items-center gap-2 rounded-xl border border-pitch-line px-3 py-1.5 text-[13px] text-pitch-muted">
      {t("week.hero.sponsor")}
      <span className="font-display font-extrabold text-white">{name}</span>
    </span>
  );
}

function ShareWeek({ week }: { week: Week }) {
  const { t } = useTranslation("market");
  return (
    <SharePicture
      label={t("week.hero.share")}
      text={t("week.share_text")}
      fileName={`puntr-v-the-market-${week.start}`}
      feature="market_week"
      build={() => ({
        kind: "dots",
        logo: ["Puntr v ", "the market"],
        title: t(`week.hero.${weekWinner(week)}`),
        sub: `${t("week.hero.periodPlain", { from: day(week.start), to: day(week.end) })}`,
        rows: SIDES_OF_THE_WEEK.map((who) => ({
          label: t(`week.caller.${who}`),
          right: week.rows.map((m) => wasRight(m, who)),
        })),
        prices: t("shareCard.prices"),
        legal: t("shareCard.legal"),
      })}
    />
  );
}

function Body({ data, week }: { data: WeekPage; week: Week | null }) {
  const { t } = useTranslation("market");
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-5">
        {week && <Split key={week.start} week={week} />}
        {!week && <Who week={null} />}
        {data.weeks.length > 1 && <Earlier weeks={data.weeks} current={data.week?.start} />}
      </div>
      <aside className="grid gap-5 md:grid-cols-2 lg:grid-cols-1">
        {data.week && <Mine start={data.week.start} />}
        {week && <Who week={week} />}
        <p className="px-1 text-sm text-muted-foreground">{t("week.rules")}</p>
      </aside>
    </div>
  );
}

const SPLIT_SHOWN = 6;

function Split({ week }: { week: Week }) {
  const { t } = useTranslation("market");
  const [all, setAll] = useState(false);
  const rows = disagreements(week);
  return (
    <Panel title={t("week.split.title")}>
      {rows.length === 0 && (
        <p className="text-[15px] text-muted-foreground">{t("week.split.none")}</p>
      )}
      <ul className="space-y-4">
        {(all ? rows : rows.slice(0, SPLIT_SHOWN)).map((m) => (
          <li
            key={m.id}
            className="space-y-2.5 border-t border-border pt-4 first:border-t-0 first:pt-0"
          >
            <Link
              to="/match/$fixtureId"
              params={{ fixtureId: m.id }}
              className="flex items-baseline justify-between gap-3 hover:underline"
            >
              <span className="min-w-0">
                <span className="block font-display text-[17px] font-extrabold leading-tight">
                  {m.home} v {m.away}
                </span>
                <span className="text-[13px] text-muted-foreground">{m.competition}</span>
              </span>
              <span className="shrink-0 font-display text-xl font-extrabold tnum">
                {m.home_score}-{m.away_score}
              </span>
            </Link>
            <ul className="grid grid-cols-3 gap-2">
              {SIDES_OF_THE_WEEK.map((who) => (
                <Verdict key={who} match={m} who={who} />
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {!all && rows.length > SPLIT_SHOWN && (
        <Button variant="outline" onClick={() => setAll(true)}>
          {t("week.split.more", { count: rows.length })}
        </Button>
      )}
    </Panel>
  );
}

function Verdict({ match, who }: { match: WeekMatch; who: Caller }) {
  const { t } = useTranslation("market");
  const { t: tm } = useTranslation("match");
  const right = wasRight(match, who);
  const Icon = right ? Check : X;
  return (
    <li
      className={cn(
        "min-w-0 space-y-0.5 rounded-2xl px-3 py-2.5",
        right ? "bg-primary-soft" : "bg-muted/60",
      )}
    >
      <span className="block text-[13px] text-muted-foreground">{t(`week.short.${who}`)}</span>
      <span className="flex items-start gap-1 text-sm font-bold leading-snug">
        <Icon
          className={cn("mt-0.5 size-4 shrink-0", right ? "text-primary" : "text-muted-foreground")}
          strokeWidth={3}
          aria-label={t(right ? "week.split.right" : "week.split.wrong")}
        />
        <span className="min-w-0 break-words">
          {match[who] === null ? t("split") : (teamOf(match, match[who]) ?? tm("selection.draw"))}
        </span>
      </span>
    </li>
  );
}

function Who({ week }: { week: Week | null }) {
  const { t } = useTranslation("market");
  return (
    <Panel title={t("week.who.title")}>
      <Notes
        items={SIDES_OF_THE_WEEK.map((who) => [
          t(`week.caller.${who}`),
          who === "community"
            ? week
              ? t("week.who.community", {
                  members: t("week.who.picks", { count: week.members }),
                  ai: week.ai,
                })
              : t("week.who.communityPlain")
            : t(`week.who.${who}`),
        ])}
      />
    </Panel>
  );
}

function Mine({ start }: { start: string }) {
  const { t } = useTranslation("market");
  const { user } = useSession();
  const { data: mine, loading } = useAsync(
    () => (user ? fetchMyWeek(start) : Promise.resolve(null)),
    [user?.id, start],
  );
  return (
    <Panel title={t("week.mine.title")}>
      {!user ? (
        <>
          <p className="text-[15px] text-muted-foreground">{t("week.mine.guest")}</p>
          <Button asChild className="w-full">
            <Link to="/join">{t("beat.hero.join")}</Link>
          </Button>
        </>
      ) : loading ? (
        <div className="h-14 animate-pulse rounded-2xl bg-muted" aria-busy="true" />
      ) : !mine || mine.picks === 0 ? (
        <p className="text-[15px] text-muted-foreground">{t("week.mine.none")}</p>
      ) : (
        <>
          <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl bg-mint px-4 py-3.5 text-mint-ink tnum">
            <span className="text-[15px] font-semibold">
              {t("week.mine.you", { right: mine.right, total: mine.picks })}
            </span>
            <span className="font-display text-[17px] font-extrabold">
              {t("week.mine.market", { right: mine.market, total: mine.picks })}
            </span>
          </p>
          <p className="text-sm text-muted-foreground">{t("week.mine.note")}</p>
        </>
      )}
    </Panel>
  );
}

function Earlier({ weeks, current }: { weeks: string[]; current: string | undefined }) {
  const { t } = useTranslation("market");
  const navigate = useNavigate({ from: "/puntr-v-the-market" });
  return (
    <Panel title={t("week.earlier")}>
      <div className="flex flex-wrap gap-2">
        {weeks.slice(0, 12).map((w, i) => (
          <Button
            key={w}
            variant={w === current ? "default" : "outline"}
            aria-pressed={w === current}
            onClick={() => void navigate({ search: i === 0 ? {} : { week: w } })}
          >
            {i === 0 ? t("week.latest") : formatDayMonth(`${w}T12:00:00+02:00`)}
          </Button>
        ))}
      </div>
    </Panel>
  );
}
