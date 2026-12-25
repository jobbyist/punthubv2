import { Link, useRouterState, useSearch } from "@tanstack/react-router";
import { createContext, useContext } from "react";
import { useTranslation } from "react-i18next";

import {
  ARENA_SPORTS,
  MATCH_LENGTH,
  QUARTER,
  STEPS_A_MINUTE,
  type ArenaSport,
} from "@/lib/fantasy-rules";
import type { ArenaContests } from "@/lib/fantasy-access";
import { cn } from "@/lib/utils";

/** The sports this member can open, set once by the Arena frame. */
export const ArenaSports = createContext<readonly ArenaSport[]>(["soccer"]);

/** Which contests take new entries, set once by the Arena frame. */
export const OpenContests = createContext<ArenaContests>({ sprints: true, cups: true });

/** Football has no name in the address, so its links are the ones members already have. */
export interface SportSearch {
  sport?: Exclude<ArenaSport, "soccer"> | undefined;
}
export const readSport = (search: Record<string, unknown>): SportSearch =>
  search["sport"] === "rugby" || search["sport"] === "basketball" ? { sport: search["sport"] } : {};
export const sportSearch = (sport: ArenaSport): SportSearch => ({
  sport: sport === "soccer" ? undefined : sport,
});

/** The sport the Arena is showing. */
export function useArenaSport(): ArenaSport {
  return useSearch({ from: "/fantasy-arena/play" }).sport ?? "soccer";
}

/** Pages that exist for every sport. From any other page the switch goes to that sport's first page. */
const SHARED = [
  "/fantasy-arena/play/squad",
  "/fantasy-arena/play/table",
  "/fantasy-arena/play/cards",
  "/fantasy-arena/play/how",
] as const;

/** Football, rugby or basketball. Only shown to members who can open more than one. */
export function SportSwitch({ sport }: { sport: ArenaSport }) {
  const { t } = useTranslation("fantasy-arena");
  const sports = useContext(ArenaSports);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (sports.length < 2) return null;
  const to = SHARED.find((p) => pathname.startsWith(p)) ?? "/fantasy-arena/play";
  return (
    <nav aria-label={t("sports.label")} className="rounded-[22px] bg-card p-1 sm:max-w-md">
      <ul className="flex gap-1">
        {ARENA_SPORTS.filter((s) => sports.includes(s)).map((s) => (
          <li key={s} className="flex-1">
            <Link
              to={to}
              search={sportSearch(s)}
              activeProps={{}}
              aria-current={s === sport ? "true" : undefined}
              className={cn(
                "flex min-h-11 items-center justify-center rounded-[18px] px-2 text-sm font-bold transition-colors",
                s === sport ? "bg-white text-black" : "text-white hover:bg-muted",
              )}
            >
              {t(`sports.name.${s}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The match clock in words: "Live, 63'", "63 minutes played" or "Third quarter, 4:12 left". */
export function useClock() {
  const { t } = useTranslation("fantasy-arena");
  return (minute: number, sport: ArenaSport) => {
    if (sport === "soccer") return t("round.live", { minute });
    if (sport === "rugby") return t("clock.rugby", { count: minute });
    const at = Math.min(minute, MATCH_LENGTH.basketball - 1);
    const left = Math.min(QUARTER - (at % QUARTER), MATCH_LENGTH.basketball - minute);
    return t(`clock.quarter.${Math.floor(at / QUARTER) + 1}`, {
      left: `${Math.floor(left / STEPS_A_MINUTE)}:${String((left % STEPS_A_MINUTE) * 10).padStart(2, "0")}`,
    });
  };
}

/** When something happened, short enough for a feed: "61'" or "Q3". */
export function useMoment() {
  const { t } = useTranslation("fantasy-arena");
  return (minute: number, sport: ArenaSport) =>
    sport === "basketball"
      ? t("clock.short", { quarter: Math.max(1, Math.ceil(minute / QUARTER)) })
      : `${minute}'`;
}
