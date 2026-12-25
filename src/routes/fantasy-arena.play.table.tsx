import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  ArenaFailed,
  ArenaLoading,
  ArenaMessage,
  bigButton,
  panel,
  quietButton,
} from "@/components/fantasy-arena/arena-parts";
import { sportSearch, useArenaSport } from "@/components/fantasy-arena/arena-sport";
import { arenaRpc } from "@/lib/fantasy-access";
import { arenaScore, forSport, useArena, type SeasonTable } from "@/lib/fantasy-arena";
import type { ArenaSport } from "@/lib/fantasy-rules";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/table")({ component: TablePage });

function TablePage() {
  const sport = useArenaSport();
  // A fresh page for each sport, so season 3 of one is never asked of another.
  return <Season key={sport} sport={sport} />;
}

function Season({ sport }: { sport: ArenaSport }) {
  const { t } = useTranslation("fantasy-arena");
  const [season, setSeason] = useState<number | null>(null);
  const { data, failed, reload } = useArena(
    () => arenaRpc<SeasonTable>("fantasy_season_table", forSport(sport, { p_season: season })),
    `season-${sport}-${season ?? "now"}`,
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            {t("table.progress", { played: data.played, rounds: data.rounds })}
          </p>
          <h1 className="font-display text-[28px] font-black tracking-[-0.03em]">
            {t("table.title", { number: data.season })}
          </h1>
        </div>
        <div className="flex gap-2">
          {data.season > 1 && (
            <button
              type="button"
              className={quietButton}
              onClick={() => setSeason(data.season - 1)}
            >
              {t("table.title", { number: data.season - 1 })}
            </button>
          )}
          {data.season < data.latest && (
            <button
              type="button"
              className={quietButton}
              onClick={() => setSeason(data.season + 1)}
            >
              {t("table.title", { number: data.season + 1 })}
            </button>
          )}
        </div>
      </header>
      {data.table.length === 0 ? (
        <ArenaMessage
          title={t("table.emptyTitle")}
          body={t("table.emptyBody")}
          action={
            <Link to="/fantasy-arena/play/squad" search={sportSearch(sport)} className={bigButton}>
              {t("home.build")}
            </Link>
          }
        />
      ) : (
        <div className={cn(panel, "overflow-x-auto p-2 sm:p-4")}>
          <table className="w-full text-[15px]">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th scope="col" className="w-12 p-3">
                  {t("table.rank")}
                </th>
                <th scope="col" className="p-3">
                  {t("table.squad")}
                </th>
                <th scope="col" className="p-3 text-right">
                  {t("table.played")}
                </th>
                <th scope="col" className="hidden p-3 text-right sm:table-cell">
                  {t("table.best")}
                </th>
                <th scope="col" className="p-3 text-right">
                  {t("table.points")}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.table.map((r, i) => (
                <tr key={i} className={cn("border-t border-border", r.me && "bg-primary/15")}>
                  <td className="p-3 font-display font-black tnum">{r.rank}</td>
                  <th scope="row" className="max-w-[180px] truncate p-3 text-left font-semibold">
                    {t("home.five", { name: r.name })}
                    {r.me && (
                      <span className="ml-2 text-xs font-bold text-primary">{t("round.you")}</span>
                    )}
                  </th>
                  <td className="p-3 text-right tnum">{r.played}</td>
                  <td className="hidden p-3 text-right tnum sm:table-cell">
                    {arenaScore(r.best, sport)}
                  </td>
                  <td className="p-3 text-right font-display text-lg font-black tnum">
                    {arenaScore(r.points, sport)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        {t(sport === "soccer" ? "table.note" : "table.noteSport")}
      </p>
    </div>
  );
}
