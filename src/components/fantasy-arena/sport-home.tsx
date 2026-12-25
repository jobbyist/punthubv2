import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  bigButton,
  Crest,
  LiveTag,
  panel,
  PlayerFace,
  quietButton,
  StaleNote,
  useRoundName,
  useWhen,
} from "@/components/fantasy-arena/arena-parts";
import { ArenaSports, OpenContests, sportSearch } from "@/components/fantasy-arena/arena-sport";
import { useSession } from "@/components/session";
import { arenaRpc } from "@/lib/fantasy-access";
import {
  arenaErrorKey,
  arenaScore,
  fetchMarket,
  forSport,
  lookup,
  readArena,
  useArena,
  type ArenaHome,
} from "@/lib/fantasy-arena";
import { ARENA_SPORTS, type ArenaSport } from "@/lib/fantasy-rules";
import { cn } from "@/lib/utils";

const h2 = "font-display text-lg font-black tracking-tight";

/** Reads again at the next kick-off, and every half minute while something is live. */
const refresh = ([home]: readonly [ArenaHome, unknown]) => {
  if (home.live.length) return 30_000;
  const next = [home.next?.locks_at, home.sprint.entered ? home.sprint.locks_at : null]
    .filter((x): x is string => Boolean(x))
    .map((x) => new Date(x).getTime() - new Date(home.now).getTime());
  return Math.min(Math.max(Math.min(...next, 10 * 60_000) + 1_500, 5_000), 10 * 60_000);
};

/** The Arena's first page in rugby and basketball (boards approved 25 December 2026). Football keeps its own page. */
export function SportHome({ sport }: { sport: Exclude<ArenaSport, "soccer"> }) {
  const { t } = useTranslation("fantasy-arena");
  const { isAdmin } = useSession();
  const contests = useContext(OpenContests);
  const everySport = useContext(ArenaSports).length === ARENA_SPORTS.length;
  const when = useWhen();
  const roundName = useRoundName();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const { data, failed, stale, reload } = useArena(
    () => Promise.all([readArena<ArenaHome>("fantasy_home", forSport(sport)), fetchMarket(sport)]),
    `home-${sport}`,
    refresh,
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const [home, market] = data;
  const look = lookup(market);
  const search = sportSearch(sport);
  /** Your captain, or the sport's dearest player until you have a five. */
  const face = (home.squad && look.players.get(home.squad.captain)) ?? market.players[0];

  async function act(fn: string, done: string) {
    setBusy(true);
    try {
      await arenaRpc(fn, forSport(sport));
      toast.success(done);
      reload();
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
      if ((e as { message?: string }).message === "no_squad")
        void navigate({ to: "/fantasy-arena/play/squad", search });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {stale && <StaleNote />}
      {home.live.map((r) => (
        <Link
          key={r.id}
          to="/fantasy-arena/play/round/$roundId"
          params={{ roundId: r.id }}
          search={search}
          className="arena-in flex items-center justify-between gap-3 rounded-3xl border border-primary/50 bg-card p-5"
        >
          <span className="space-y-2">
            <LiveTag minute={r.minute ?? 0} sport={sport} />
            <span className="block font-display text-lg font-extrabold">{roundName(r)}</span>
          </span>
          <span className="flex items-center gap-1 text-sm font-bold text-primary">
            {t("home.watch")} <ChevronRight className="size-4" aria-hidden />
          </span>
        </Link>
      ))}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="space-y-5">
          <section className={cn(panel, "space-y-4 !rounded-[28px]")} aria-labelledby="sport-next">
            <div className="grid grid-cols-[1fr_120px] items-end gap-4">
              <div>
                <p className="mb-1.5 text-sm text-muted-foreground">{t("sports.nextRound")}</p>
                <h1
                  id="sport-next"
                  className="font-display text-[32px] font-black leading-none tracking-[-0.04em] first-letter:uppercase"
                >
                  {home.next ? when(home.next.locks_at) : t("sports.soon")}
                </h1>
              </div>
              {face && (
                <span className="block h-[148px] w-[120px] overflow-hidden rounded-[20px]">
                  <PlayerFace player={face} club={look.clubs.get(face.club)} />
                </span>
              )}
            </div>
            <Link
              to="/fantasy-arena/play/squad"
              search={search}
              className={cn(bigButton, "!w-full")}
            >
              {t(home.squad ? "sports.seeFive" : "home.build")}
            </Link>
            {!home.squad && (
              <p className="text-sm text-muted-foreground">{t(`sports.shape.${sport}`)}</p>
            )}
          </section>
          <ul className="flex justify-between gap-1.5 rounded-[22px] bg-card p-3.5">
            {market.clubs.map((c) => (
              <li key={c.slug} className="min-w-0 flex-1">
                <Crest club={c} className="h-auto max-h-[72px] w-full" />
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-5">
          <section
            className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-muted p-5"
            aria-labelledby="sport-sprint"
          >
            <div className="min-w-[180px] flex-1">
              <h2 id="sport-sprint" className={h2}>
                {t("sports.sprint")}
              </h2>
              <p className="text-sm text-muted-foreground">{t(`sports.sprintTimes.${sport}`)}</p>
              <p className="mt-1 text-sm font-semibold">
                {t("sprint.next", { when: when(home.sprint.locks_at) })}
              </p>
            </div>
            {home.sprint.entered && home.sprint.id ? (
              <Link
                to="/fantasy-arena/play/round/$roundId"
                params={{ roundId: home.sprint.id }}
                search={search}
                className={cn(quietButton, "min-h-12")}
              >
                {t("sports.joined")}
              </Link>
            ) : !contests.sprints ? (
              <p className="text-sm font-semibold text-muted-foreground">{t("contestOff")}</p>
            ) : (
              <button
                type="button"
                disabled={busy}
                className={cn(quietButton, "min-h-12")}
                onClick={() => void act("fantasy_join_sprint", t("sprint.joined"))}
              >
                {t("sports.join")}
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                disabled={busy}
                className={cn(quietButton, "w-full")}
                onClick={() => void act("fantasy_admin_quick_sprint", t("sprint.quickDone"))}
              >
                {t("sprint.quick")}
              </button>
            )}
          </section>

          <Link
            to="/fantasy-arena/play/table"
            search={search}
            className="flex items-center justify-between gap-3 rounded-3xl bg-muted p-5"
          >
            <span>
              <span className={cn(h2, "block")}>{t("sports.table")}</span>
              <span className="block text-sm text-muted-foreground">
                {home.season
                  ? t("sports.rank", { rank: home.season.rank, count: home.season.of })
                  : home.next?.season === 1 && home.next.number === 1
                    ? t(`sports.firstSeason.${sport}`, { when: when(home.next.locks_at) })
                    : t("sports.notRanked")}{" "}
                {t("sports.ownTable")}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden />
          </Link>

          {home.recent.length > 0 && (
            <section className={cn(panel, "space-y-3")} aria-labelledby="sport-recent">
              <h2 id="sport-recent" className={h2}>
                {t("home.recent")}
              </h2>
              <ul className="divide-y divide-border">
                {home.recent.map((r) => (
                  <li key={r.id}>
                    <Link
                      to="/fantasy-arena/play/round/$roundId"
                      params={{ roundId: r.id }}
                      search={search}
                      className="flex min-h-12 items-center justify-between gap-3 py-2 text-[15px]"
                    >
                      <span className="font-semibold">{roundName(r)}</span>
                      <span className="flex items-center gap-3">
                        <span className="whitespace-nowrap text-sm text-muted-foreground">
                          {t("home.placed", { rank: r.rank, count: r.of })}
                        </span>
                        <span className="font-display text-lg font-black text-primary tnum">
                          {arenaScore(r.points, sport)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {everySport && (
            <Link
              to="/fantasy-arena/play/badges"
              search={search}
              className="block rounded-3xl bg-card p-5"
            >
              <span className={cn(h2, "block text-[var(--arena-gold)]")}>
                {t("badges.name.triple_threat")}
              </span>
              <span className="block text-sm text-muted-foreground">{t("sports.triple")}</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
