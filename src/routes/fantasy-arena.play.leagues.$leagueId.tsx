import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import {
  ArenaFailed,
  ArenaLoading,
  ArenaMessage,
  bigButton,
  LiveTag,
  panel,
  StaleNote,
  useWhen,
} from "@/components/fantasy-arena/arena-parts";
import { readArena, useArena, type LeagueState } from "@/lib/fantasy-arena";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/leagues/$leagueId")({
  component: LeaguePage,
});

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function LeaguePage() {
  const { t } = useTranslation("fantasy-arena");
  const { leagueId } = Route.useParams();
  const when = useWhen();
  const { data, failed, stale, reload } = useArena(
    () =>
      UUID.test(leagueId)
        ? readArena<LeagueState>("fantasy_league", { p_league: leagueId }).catch(
            (e: { message?: string }) => {
              if (e.message === "league_not_found") return "missing" as const;
              throw e;
            },
          )
        : Promise.resolve("missing" as const),
    leagueId,
    (s) => (s !== "missing" && s.round && s.round.status === "locked" ? 10_000 : null),
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const back = (
    <Link to="/fantasy-arena/play/leagues" className={bigButton}>
      {t("leagues.back")}
    </Link>
  );
  if (data === "missing")
    return (
      <ArenaMessage
        title={t("leagues.missingTitle")}
        body={t("leagues.missingBody")}
        action={back}
      />
    );

  return (
    <div className="space-y-5">
      {stale && <StaleNote />}
      <header>
        <Link
          to="/fantasy-arena/play/leagues"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-white"
        >
          <ArrowLeft className="size-4" aria-hidden /> {t("leagues.title")}
        </Link>
        <h1 className="font-display text-[28px] font-black tracking-[-0.03em]">{data.name}</h1>
      </header>
      {!data.round ? (
        <ArenaMessage
          title={t("leagues.firstTitle")}
          body={t("leagues.firstBody", { when: data.next_at ? when(data.next_at) : "" })}
          action={
            <Link to="/fantasy-arena/play/squad" className={bigButton}>
              {t("tabs.squad")}
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
          <section className="space-y-3" aria-labelledby="league-h2h">
            <div className="flex items-center justify-between gap-3">
              <h2 id="league-h2h" className="font-display text-xl font-extrabold">
                {t("leagues.h2h", { number: data.round.number })}
              </h2>
              {data.round.status === "locked" ? (
                <LiveTag minute={data.round.minute ?? 0} />
              ) : (
                <span className="text-sm text-muted-foreground">{t("round.final")}</span>
              )}
            </div>
            <ul className="space-y-3">
              {data.matchups.map((m, i) => (
                <li
                  key={i}
                  className={cn("rounded-3xl bg-card p-4", m.mine && "ring-2 ring-primary")}
                >
                  {m.b === null ? (
                    <p className="text-[15px]">
                      <strong>{t("home.five", { name: m.a })}</strong>{" "}
                      <span className="text-muted-foreground">{t("leagues.rest")}</span>
                    </p>
                  ) : (
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-[15px] font-semibold">
                      <span className={cn("truncate text-right", m.a_me && "text-primary")}>
                        {m.a}
                      </span>
                      <span className="whitespace-nowrap font-display text-2xl font-black tnum">
                        {m.a_points ?? 0} - {m.b_points ?? 0}
                      </span>
                      <span className={cn("truncate", m.b_me && "text-primary")}>{m.b}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <Link
              to="/fantasy-arena/play/round/$roundId"
              params={{ roundId: data.round.id }}
              className="inline-flex min-h-11 items-center text-sm font-bold text-primary"
            >
              {t("leagues.seeRound")}
            </Link>
          </section>

          <section className={cn(panel, "space-y-3")} aria-labelledby="league-table">
            <h2 id="league-table" className="font-display text-xl font-extrabold">
              {t("table.title", { number: data.season })}
            </h2>
            {data.table.length === 0 ? (
              <p className="text-[15px] text-muted-foreground">{t("leagues.tableEmpty")}</p>
            ) : (
              <div className="-mx-2 overflow-x-auto">
                <table className="w-full text-[15px]">
                  <thead>
                    <tr className="text-right text-xs text-muted-foreground">
                      <th scope="col" className="p-2 text-left">
                        {t("table.rank")}
                      </th>
                      <th scope="col" className="p-2 text-left">
                        {t("table.squad")}
                      </th>
                      {(["w", "d", "l"] as const).map((k) => (
                        <th key={k} scope="col" className="p-2">
                          <abbr title={t(`leagues.${k}Long`)} className="no-underline">
                            {t(`leagues.${k}`)}
                          </abbr>
                        </th>
                      ))}
                      <th scope="col" className="p-2">
                        {t("leagues.scored")}
                      </th>
                      <th scope="col" className="p-2">
                        {t("leagues.score")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.table.map((r, i) => (
                      <tr
                        key={i}
                        className={cn(
                          "border-t border-border text-right tnum",
                          r.me && "bg-primary/15",
                        )}
                      >
                        <td className="p-2 text-left font-display font-black">{r.rank}</td>
                        <th
                          scope="row"
                          className="max-w-[120px] truncate p-2 text-left font-semibold"
                        >
                          {r.name}
                        </th>
                        <td className="p-2">{r.w}</td>
                        <td className="p-2">{r.d}</td>
                        <td className="p-2">{r.l}</td>
                        <td className="p-2">{r.points}</td>
                        <td className="p-2 font-display text-lg font-black">{r.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-sm text-muted-foreground">{t("leagues.rules")}</p>
          </section>
        </div>
      )}
    </div>
  );
}
