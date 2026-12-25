import {
  createFileRoute,
  Link,
  Navigate,
  Outlet,
  retainSearchParams,
  useRouterState,
} from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import "@/components/fantasy-arena/arena.css";
import { ArenaLandingInside } from "@/components/fantasy-arena/arena-landing";
import { ArenaLoading, ArenaMessage, bigButton } from "@/components/fantasy-arena/arena-parts";
import {
  ArenaSports,
  OpenContests,
  readSport,
  SportSwitch,
  sportSearch,
  useArenaSport,
  type SportSearch,
} from "@/components/fantasy-arena/arena-sport";
import { FeatureLogo } from "@/components/feature/feature-logo";
import { RgNotice } from "@/components/rg-notice";
import { useCardsOpen } from "@/lib/arena-cards/data";
import { usePilotAccess } from "@/lib/arena-story/data";
import { useArenaStatus } from "@/lib/fantasy-access";
import { headT } from "@/lib/i18n/head";
import { getMemberSignals } from "@/lib/member-signals.functions";

export const Route = createFileRoute("/fantasy-arena/play")({
  validateSearch: (search: Record<string, unknown>): SportSearch => readSport(search),
  // Every Arena link keeps the sport you are on.
  search: { middlewares: [retainSearchParams(["sport"])] },
  head: ({ match }) => {
    const t = headT(match.context.locale, "fantasy-arena");
    return {
      meta: [{ title: t("meta.play") }, { name: "robots", content: "noindex, nofollow" }],
    };
  },
  component: ArenaFrame,
});

/** Mini-Leagues and the cup are played with a football five; Story Mode and Face-Off are football too. */
const TABS = [
  { key: "home", to: "/fantasy-arena/play" },
  { key: "story", to: "/fantasy-arena/play/story" },
  { key: "faceoff", to: "/fantasy-arena/play/face-off" },
  { key: "squad", to: "/fantasy-arena/play/squad" },
  { key: "table", to: "/fantasy-arena/play/table" },
  { key: "leagues", to: "/fantasy-arena/play/leagues", football: true },
  { key: "cup", to: "/fantasy-arena/play/cup", football: true },
  { key: "cards", to: "/fantasy-arena/play/cards" },
  { key: "badges", to: "/fantasy-arena/play/badges" },
  { key: "how", to: "/fantasy-arena/play/how" },
] as const;

/** Everything inside the Arena. Anyone without access gets the landing page here too, and the database refuses them. */
function ArenaFrame() {
  const { t } = useTranslation("fantasy-arena");
  const { access, paused, sports, everyone, contests } = useArenaStatus();
  const sport = useArenaSport();
  const pilot = usePilotAccess();
  const cards = useCardsOpen();
  const onBreak = useOnBreak(access === "closed");
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const tabs = useRef<HTMLUListElement>(null);
  // On a phone the tabs scroll sideways: keep the current one in view.
  useEffect(() => {
    const strip = tabs.current?.parentElement;
    const active = tabs.current?.querySelector<HTMLElement>('[data-status="active"]');
    if (strip && active)
      strip.scrollLeft = active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2;
  }, [pathname, access, sport]);
  if (onBreak) return <OnBreak />;
  if (access === "guest" || access === "closed") return <ArenaLandingInside />;
  // A link to a sport this member cannot open yet shows football instead.
  if (access === "open" && !sports.includes(sport))
    return <Navigate to="/fantasy-arena/play" search={sportSearch("soccer")} replace />;
  const football = sport === "soccer";
  // Story and Face-Off show only while they are on. "How to play" then moves to a link on football's first tab.
  const tabList = TABS.filter((tab) =>
    tab.key === "story" || tab.key === "faceoff"
      ? football && pilot[tab.key]
      : tab.key === "cards"
        ? cards
        : tab.key === "how"
          ? !football || (!pilot.story && !pilot.faceoff)
          : football || !("football" in tab),
  );
  // An episode or a match fills the screen: no tabs to hit by accident.
  const playing = /\/(story\/run|face-off)\/./.test(pathname);
  return (
    <main className="stage arena min-h-[80vh]">
      <div className="mx-auto max-w-[1080px] space-y-5 px-4 pb-10 pt-5 sm:px-6 lg:pt-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/fantasy-arena/play" className="rounded-xl">
            <FeatureLogo Icon={Trophy} lead="Fantasy " accent="Arena" onInk />
          </Link>
          {access === "open" && !everyone && (
            <span className="rounded-full border border-input px-3 py-1 text-xs font-semibold text-muted-foreground">
              {t("early")}
            </span>
          )}
        </header>
        {!playing && (
          <>
            <ArenaSports.Provider value={sports}>
              <SportSwitch sport={sport} />
            </ArenaSports.Provider>
            <nav
              aria-label={t("tabs.label")}
              className="relative -mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0"
            >
              <ul ref={tabs} className="flex w-max gap-2">
                {tabList.map(({ key, to }) => (
                  <li key={key}>
                    <Link
                      to={to}
                      activeOptions={{ exact: key === "home" }}
                      className="inline-flex min-h-11 items-center rounded-full bg-muted px-4 text-sm font-semibold text-white transition-colors hover:brightness-125"
                      activeProps={{ className: "!bg-primary !text-primary-foreground" }}
                    >
                      {t(`tabs.${key}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </>
        )}
        {paused && football && (
          <p role="status" className="rounded-3xl bg-card p-5 text-[15px]">
            <strong className="block font-display text-lg font-extrabold">
              {t("paused.title")}
            </strong>
            {t("paused.body")}
          </p>
        )}
        {access === "loading" ? (
          <ArenaLoading />
        ) : (
          <ArenaSports.Provider value={sports}>
            <OpenContests.Provider value={contests}>
              <Outlet />
            </OpenContests.Provider>
          </ArenaSports.Provider>
        )}
        <footer className="space-y-2 pt-4 text-center">
          <Link
            to="/feedback"
            search={{ page: "Fantasy Arena" }}
            className="inline-flex min-h-11 items-center rounded-2xl border border-input px-4 text-sm font-semibold hover:bg-muted"
          >
            {t("feedback")}
          </Link>
          <p className="text-xs text-muted-foreground">
            {t(pilot.story || pilot.faceoff ? "inventedPilot" : "invented")}
          </p>
          <RgNotice variant="compact" />
        </footer>
      </div>
    </main>
  );
}

/** Someone without access may be on a break they chose. They get that answer, not an invitation to play. */
function useOnBreak(closed: boolean) {
  const [onBreak, setOnBreak] = useState(false);
  useEffect(() => {
    if (!closed) return setOnBreak(false);
    let live = true;
    getMemberSignals()
      .then((s) => live && setOnBreak(s.onBreak))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [closed]);
  return onBreak;
}

function OnBreak() {
  const { t } = useTranslation("fantasy-arena");
  return (
    <main className="stage arena min-h-[80vh]">
      <div className="mx-auto max-w-[520px] space-y-5 px-4 py-10">
        <ArenaMessage
          title={t("onBreak.title")}
          body={t("onBreak.body")}
          action={
            <Link to="/account/responsible-play" className={bigButton}>
              {t("onBreak.settings")}
            </Link>
          }
        />
        <RgNotice />
      </div>
    </main>
  );
}
