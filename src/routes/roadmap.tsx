import { usePuntPicksPublic } from "@/hooks/use-puntpicks-public";
import { builderReleased } from "@/lib/slips/builder";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  BrainCircuit,
  Check,
  CircleDot,
  Clapperboard,
  Clock,
  Coins,
  Gift,
  Handshake,
  Languages,
  Layers,
  ListChecks,
  PenLine,
  Share2,
  Smartphone,
  Swords,
  type LucideIcon,
} from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { PitchLines } from "@/components/feature/feature-hero";
import { PageHeading } from "@/components/layout/app-shell";
import { RgNotice } from "@/components/rg-notice";
import { Button } from "@/components/ui/button";
import { ComingUp, NewOnPuntr } from "@/components/updates/updates-lists";
import { trackEvent } from "@/lib/analytics";
import { openArenaExtras, openArenaSports } from "@/lib/fantasy-access";
import { openMarketFeatures } from "@/lib/market/api";
import { formatDate } from "@/lib/format";
import { headT } from "@/lib/i18n/head";
import { PAYMENTS_ENABLED } from "@/lib/flags";
import { comingUpdates, destinationOf, laterUpdates } from "@/lib/puntr-updates";
import { buildRoadmap, countLive, type RoadmapItem, type RoadmapStage } from "@/lib/roadmap";
import { getRoadmapStatus } from "@/lib/roadmap.functions";

export const Route = createFileRoute("/roadmap")({
  loader: async () => {
    const [status, arena, extras, market] = await Promise.all([
      getRoadmapStatus(),
      openArenaSports(),
      openArenaExtras(),
      openMarketFeatures(),
    ]);
    return { status, arena, extras, market };
  },
  head: ({ match }) => {
    const t = headT(match.context.locale, "roadmap");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/roadmap" }],
      meta: [
        { title: t("meta.title") },
        { name: "description", content: t("meta.description") },
        { property: "og:title", content: t("meta.ogTitle") },
        { property: "og:description", content: t("meta.description") },
        { property: "og:type", content: "website" },
      ],
    };
  },
  component: Roadmap,
});

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "9 Nov" from YYYY-MM-DD, with the year when it differs from the launch year. */
function shortDate(iso: string, launchYear: string): string {
  const [y, m, d] = iso.split("-");
  const base = `${Number(d)} ${SHORT_MONTHS[Number(m) - 1]}`;
  return y === launchYear ? base : `${base} ${y}`;
}

/** "4 to 10 Jan 2027": the year once, on the last day. */
function dateRange(from: string, to: string, launchYear: string) {
  return { from: shortDate(from, to.slice(0, 4)), to: shortDate(to, launchYear) };
}

const STAGE_STYLE: Record<RoadmapStage, string> = {
  live: "bg-primary text-primary-foreground",
  launching: "bg-primary-soft text-primary",
  inProgress: "bg-primary-soft text-primary",
  next: "bg-sun text-sun-ink",
  planned: "bg-muted text-muted-foreground",
};

function StageIcon({ stage }: { stage: RoadmapStage }) {
  if (stage === "live") return <Check className="size-4" aria-hidden />;
  if (stage === "planned") return <Clock className="size-4" aria-hidden />;
  return <CircleDot className="size-4" aria-hidden />;
}

function SportRow({ item, launch, last }: { item: RoadmapItem; launch: string; last: boolean }) {
  const { t } = useTranslation("roadmap");
  const year = launch.slice(0, 4);
  const live = item.stage === "live";
  // Football went live with Puntr itself. A sport switched on later shows its badge only.
  const dates = !live
    ? t("dates", dateRange(item.from, item.to, year))
    : item.sport === "soccer"
      ? t("since", { date: shortDate(launch, year) })
      : "";
  return (
    <li className="relative grid grid-cols-[28px_1fr] gap-3 sm:grid-cols-[176px_28px_1fr] sm:gap-4">
      <p className="hidden whitespace-nowrap pt-[1.15rem] text-right text-sm font-bold tnum sm:block">
        {dates}
      </p>
      <div className="relative flex justify-center">
        <span
          className={`relative z-10 mt-3.5 grid size-7 place-items-center rounded-full ${
            live
              ? "bg-primary text-primary-foreground"
              : "border-2 border-border bg-card text-muted-foreground"
          }`}
        >
          <StageIcon stage={item.stage} />
        </span>
        {!last && <span className="absolute -bottom-3.5 top-10 w-0.5 bg-border" aria-hidden />}
      </div>
      <Link
        to="/sports/$sport"
        params={{ sport: item.sport }}
        onClick={() => trackEvent("roadmap_link_clicked", { destination: item.sport })}
        className={`card-surface card-interactive mb-3 block p-4 ${live ? "border-primary/40" : ""}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg">{t(`sport.${item.sport}.name`)}</h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STAGE_STYLE[item.stage]}`}
          >
            {item.stage === "launching"
              ? t("stage.launching", { date: shortDate(item.from, year) })
              : t(`stage.${item.stage}`)}
          </span>
        </div>
        {dates && (
          <span className="mt-1 block text-[13px] font-semibold tnum sm:hidden">{dates}</span>
        )}
        <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
          {t(`sport.${item.sport}.body`)}
        </span>
        {live && item.sport === "soccer" && (
          <span className="mt-2 inline-block text-sm font-semibold text-primary">
            {t("sport.soccer.cta")}
          </span>
        )}
      </Link>
    </li>
  );
}

/** Tools and programmes that are open today. Prices come from the plan catalogue and are checked in roadmap.test.ts. */
const HERE = [
  ["puntAi", "/punt-ai", BrainCircuit],
  ["puntPicks", "/puntpicks", PenLine],
  ["builder", "/betslip-builder", ListChecks],
  ["pro", "/pricing", BadgeCheck],
  ["wallet", "/pricing", Coins],
  ["rewards", "/rewards", Gift],
  ["ambassadors", "/brand-ambassadors", Handshake],
] as const;

const LATER_ICON = {
  fantasyArena: Swords,
  arenaStory: Clapperboard,
  arenaFaceoff: Handshake,
  arenaCards: Layers,
  apps: Smartphone,
  languages: Languages,
  referrals: Share2,
} as const;

const CARD = "card-surface flex h-full gap-3 p-4";

function CardBody({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-base font-extrabold leading-snug">{title}</span>
        <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{body}</span>
      </span>
    </>
  );
}

function Roadmap() {
  const { t } = useTranslation("roadmap");
  const { t: tu } = useTranslation("updates");
  const puntPicksLive = usePuntPicksPublic();
  const { status, arena, extras, market } = Route.useLoaderData();
  const now = Date.parse(status.checkedAt);
  const items = buildRoadmap(status);
  const live = countLive(items);
  const here = HERE.filter(([key]) => {
    if (key === "puntPicks") return puntPicksLive;
    if (key === "builder") return builderReleased(now);
    if (key === "puntAi" || key === "pro" || key === "wallet") return PAYMENTS_ENABLED;
    return true;
  });
  useEffect(() => {
    trackEvent("roadmap_viewed", { count: live });
    // Once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-6 sm:py-12">
      <PageHeading eyebrow={t("eyebrow")} title={t("title")} subtitle={t("intro")} />

      {comingUpdates(now, arena).length > 0 && (
        <section
          className="stage relative isolate overflow-hidden rounded-[1.75rem] p-5 sm:p-8"
          aria-labelledby="roadmap-coming"
        >
          <PitchLines />
          <h2 id="roadmap-coming" className="mb-5 text-2xl text-white sm:text-3xl">
            {t("comingTitle")}
          </h2>
          <ComingUp now={now} arena={arena} place="roadmap" wide />
        </section>
      )}

      <section className="puntr-reveal mt-12" aria-labelledby="roadmap-new">
        <h2 id="roadmap-new" className="text-2xl sm:text-3xl">
          {tu("newTitle")}
        </h2>
        <NewOnPuntr
          now={now}
          arena={arena}
          extras={extras}
          market={market}
          place="roadmap"
          className="mt-5 lg:grid-cols-3"
        />
      </section>

      <section className="puntr-reveal mt-12" aria-labelledby="roadmap-sports">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h2 id="roadmap-sports" className="text-2xl sm:text-3xl">
            {t("sportsTitle")}
          </h2>
          <p className="text-sm font-semibold tnum">
            <span className="text-primary">{t("summary.live", { count: live })}</span>
            <span className="text-muted-foreground">
              {" · "}
              {t("summary.planned", { count: items.length - live })}
            </span>
          </p>
        </div>
        <p className="mb-6 mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          {t("sportsIntro", { launch: formatDate(`${status.launch}T12:00:00+02:00`) })}
        </p>
        <ol>
          {items.map((item, i) => (
            <SportRow
              key={item.sport}
              item={item}
              launch={status.launch}
              last={i === items.length - 1}
            />
          ))}
        </ol>
        <p className="text-sm text-muted-foreground">{t("note")}</p>
      </section>

      <section className="puntr-reveal mt-12" aria-labelledby="roadmap-here">
        <h2 id="roadmap-here" className="text-2xl sm:text-3xl">
          {t("releasesTitle")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">{t("releasesIntro")}</p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {here.map(([key, to, Icon]) => (
            <li key={key}>
              <Link
                to={to}
                className={`${CARD} card-interactive`}
                onClick={() =>
                  trackEvent("roadmap_link_clicked", { destination: destinationOf(key) })
                }
              >
                <CardBody icon={Icon} title={t(`here.${key}.title`)} body={t(`here.${key}.body`)} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="puntr-reveal mt-12" aria-labelledby="roadmap-later">
        <h2 id="roadmap-later" className="text-2xl sm:text-3xl">
          {t("laterTitle")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">{t("laterIntro")}</p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {laterUpdates(now, arena, extras).map(({ key, to }) => {
            const body = (
              <CardBody
                icon={LATER_ICON[key]}
                title={tu(`later.${key}.title`)}
                body={tu(`later.${key}.body`)}
              />
            );
            return (
              <li key={key}>
                {to ? (
                  <Link
                    to={to}
                    className={`${CARD} card-interactive`}
                    onClick={() =>
                      trackEvent("roadmap_link_clicked", { destination: destinationOf(key) })
                    }
                  >
                    {body}
                  </Link>
                ) : (
                  <div className={CARD}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="puntr-reveal card-surface mt-12 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl">{t("suggest.title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("suggest.body")}</p>
        </div>
        <Button asChild>
          <Link to="/support">{t("suggest.cta")}</Link>
        </Button>
      </section>
      <RgNotice variant="compact" className="mt-6" />
    </div>
  );
}
