import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowUp } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { placeOf } from "@/lib/league-what-if";
import {
  fetchStandings,
  LEAGUE_CODE,
  MIN_PICKS_TO_RANK,
  showsMemberCount,
  type LeagueSummary,
} from "@/lib/leagues-data";
import { currentWeekStart } from "@/lib/pick-data";

export type LeaguePlace = ReturnType<typeof placeOf> & { settled: number };

/** Where the member stands in each of their leagues. Movement compares with the table without this week's points. */
export function useLeaguePlaces(leagues: LeagueSummary[] | null, userId: string | undefined) {
  const [places, setPlaces] = useState<Record<string, LeaguePlace>>({});
  useEffect(() => {
    if (!leagues?.length || !userId) return;
    let live = true;
    const week = currentWeekStart();
    for (const l of leagues) {
      Promise.all([fetchStandings(l.id), fetchStandings(l.id, week)])
        .then(([all, now]) => {
          const gained = new Map(now.map((r) => [r.user_id, r]));
          const before = all
            .map((r) => {
              const w = gained.get(r.user_id);
              const settled = r.picks_settled - (w?.picks_settled ?? 0);
              return {
                ...r,
                points: r.points - (w?.points ?? 0),
                picks_settled: settled,
                ranked: settled >= MIN_PICKS_TO_RANK,
              };
            })
            .sort((a, b) => b.points - a.points);
          const mine = all.find((r) => r.user_id === userId);
          if (live)
            setPlaces((p) => ({
              ...p,
              [l.id]: { ...placeOf(all, before, userId), settled: mine?.picks_settled ?? 0 },
            }));
        })
        .catch((e: unknown) => console.warn("league place unavailable", e));
    }
    return () => {
      live = false;
    };
  }, [leagues, userId]);
  return places;
}

export function LeagueCard({
  league,
  place,
  index,
}: {
  league: LeagueSummary;
  place: LeaguePlace | undefined;
  index: number;
}) {
  const { t } = useTranslation("leagues");
  const still = useReducedMotion();
  const moved = place?.moved ?? null;
  return (
    <motion.li
      initial={still ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
    >
      <Link
        to="/leagues/$leagueId"
        params={{ leagueId: league.id }}
        className="flex min-h-24 items-center justify-between gap-4 rounded-[1.375rem] bg-sun p-5 text-sun-ink transition hover:brightness-95"
      >
        <span className="min-w-0">
          <span className="block truncate font-display text-xl font-extrabold">{league.name}</span>
          <span className="mt-1 block text-sm">
            {showsMemberCount(league.members)
              ? t("hub.members", { count: league.members })
              : t("hub.membersNew")}
            {league.scoring_mode === "score" ? `, ${t("hub.simple").toLowerCase()}` : ""}
          </span>
        </span>
        <span className="shrink-0 text-right">
          {place?.rank ? (
            <>
              <span className="block font-display text-3xl font-extrabold leading-none tnum">
                {place.rank}
              </span>
              {moved !== null && (
                <span className="mt-1 flex items-center justify-end gap-0.5 text-sm font-semibold">
                  {moved > 0 && <ArrowUp className="size-4" aria-hidden />}
                  {moved < 0 && <ArrowDown className="size-4" aria-hidden />}
                  {moved === 0
                    ? t("move.same")
                    : t(moved > 0 ? "move.up" : "move.down", { count: Math.abs(moved) })}
                </span>
              )}
            </>
          ) : place ? (
            <span className="text-sm font-semibold">
              {t("hub.unranked", { count: place.settled, min: MIN_PICKS_TO_RANK })}
            </span>
          ) : null}
        </span>
      </Link>
    </motion.li>
  );
}

/** "I have a code": takes the seven-character code, or a pasted invite link, to the league's invite page. */
export function LeagueCodeButton() {
  const { t } = useTranslation("leagues");
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [bad, setBad] = useState(false);

  function go(e: FormEvent) {
    e.preventDefault();
    const raw = value.trim();
    const code = (/\/l\/([^/?#]+)/.exec(raw)?.[1] ?? raw).toUpperCase();
    if (!LEAGUE_CODE.test(code)) return setBad(true);
    void navigate({ to: "/l/$code", params: { code } });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-13 flex-1 rounded-2xl text-base"
        onClick={() => setOpen(true)}
      >
        {t("hub.codeCta")}
      </Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle className="text-2xl">{t("hub.codeCta")}</DrawerTitle>
            <DrawerDescription>{t("hub.codeHint")}</DrawerDescription>
          </DrawerHeader>
          <form onSubmit={go} className="px-4 pb-8">
            <label htmlFor="league-code" className="text-sm font-semibold">
              {t("hub.codeLabel")}
            </label>
            <Input
              id="league-code"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setBad(false);
              }}
              autoCapitalize="characters"
              autoComplete="off"
              aria-invalid={bad}
              aria-describedby={bad ? "league-code-bad" : undefined}
              className="mt-2 h-14 rounded-2xl text-center font-display text-2xl font-extrabold"
            />
            {bad && (
              <p id="league-code-bad" role="alert" className="mt-2 text-sm text-destructive">
                {t("hub.codeBad")}
              </p>
            )}
            <Button type="submit" className="mt-4 h-13 w-full rounded-2xl text-base">
              {t("hub.codeGo")}
            </Button>
          </form>
        </DrawerContent>
      </Drawer>
    </>
  );
}
