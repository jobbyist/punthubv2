import {
  createFileRoute,
  Link,
  Navigate,
  Outlet,
  retainSearchParams,
  useRouterState,
} from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import "@/components/fantasy-arena/arena.css";
import { ArenaLanding } from "@/components/fantasy-arena/arena-landing";
import { ArenaLoading } from "@/components/fantasy-arena/arena-parts";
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
import { useArenaStatus } from "@/lib/fantasy-access";
import { headT } from "@/lib/i18n/head";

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

/** Mini-Leagues and the cup are played with a football five. */
const TABS = [
  { key: "home", to: "/fantasy-arena/play" },
  { key: "squad", to: "/fantasy-arena/play/squad" },
  { key: "table", to: "/fantasy-arena/play/table" },
  { key: "leagues", to: "/fantasy-arena/play/leagues", football: true },
  { key: "cup", to: "/fantasy-arena/play/cup", football: true },
  { key: "badges", to: "/fantasy-arena/play/badges" },
  { key: "how", to: "/fantasy-arena/play/how" },
] as const;

/** Everything inside the Arena. Anyone without access gets the landing page here too, and the database refuses them. */
function ArenaFrame() {
  const { t } = useTranslation("fantasy-arena");
  const { access, paused, sports, everyone, contests } = useArenaStatus();
  const sport = useArenaSport();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const tabs = useRef<HTMLUListElement>(null);
  // On a phone the tabs scroll sideways: keep the current one in view.
  useEffect(() => {
    const strip = tabs.current?.parentElement;
    const active = tabs.current?.querySelector<HTMLElement>('[data-status="active"]');
    if (strip && active)
      strip.scrollLeft = active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2;
  }, [pathname, access, sport]);
  if (access === "guest" || access === "closed") return <ArenaLanding />;
  // A link to a sport this member cannot open yet shows football instead.
  if (access === "open" && !sports.includes(sport))
    return <Navigate to="/fantasy-arena/play" search={sportSearch("soccer")} replace />;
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
        <ArenaSports.Provider value={sports}>
          <SportSwitch sport={sport} />
        </ArenaSports.Provider>
        <nav
          aria-label={t("tabs.label")}
          className="relative -mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0"
        >
          <ul ref={tabs} className="flex w-max gap-2">
            {TABS.filter((tab) => sport === "soccer" || !("football" in tab)).map(({ key, to }) => (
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
        {paused && sport === "soccer" && (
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
          <p className="text-xs text-muted-foreground">{t("invented")}</p>
          <RgNotice variant="compact" />
        </footer>
      </div>
    </main>
  );
}
