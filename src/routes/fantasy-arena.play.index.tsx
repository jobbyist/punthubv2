import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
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
  Pitch,
  quietButton,
  StaleNote,
  toSpots,
  useRoundName,
  useWhen,
} from "@/components/fantasy-arena/arena-parts";
import { OpenContests, useArenaSport } from "@/components/fantasy-arena/arena-sport";
import { SportHome } from "@/components/fantasy-arena/sport-home";
import { useSession } from "@/components/session";
import { usePilotAccess } from "@/lib/arena-story/data";
import { arenaRpc } from "@/lib/fantasy-access";
import {
  arenaErrorKey,
  fetchMarket,
  lookup,
  readArena,
  surname,
  useArena,
  type ArenaExtras,
  type ArenaHome,
} from "@/lib/fantasy-arena";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/")({ component: ArenaIndex });

function ArenaIndex() {
  const sport = useArenaSport();
  return sport === "soccer" ? <ArenaHomePage /> : <SportHome key={sport} sport={sport} />;
}

const h2 = "font-display text-xl font-extrabold tracking-tight";

/** Reads again at the next kick-off, and every half minute while something is live. */
const refresh = ([home, , extras]: readonly [ArenaHome, unknown, ArenaExtras]) => {
  if (home.live.length || extras.cup.live) return 30_000;
  const next = [home.next?.locks_at, home.sprint.entered ? home.sprint.locks_at : null]
    .filter((x): x is string => Boolean(x))
    .map((x) => new Date(x).getTime() - new Date(home.now).getTime());
  return Math.min(Math.max(Math.min(...next, 10 * 60_000) + 1_500, 5_000), 10 * 60_000);
};

function ArenaHomePage() {
  const { t } = useTranslation("fantasy-arena");
  const { isAdmin } = useSession();
  const pilot = usePilotAccess();
  const contests = useContext(OpenContests);
  const when = useWhen();
  const roundName = useRoundName();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const { data, failed, stale, reload } = useArena(
    async () => {
      const [home, market] = await Promise.all([
        readArena<ArenaHome>("fantasy_home"),
        fetchMarket(),
      ]);
      return [home, market, await arenaRpc<ArenaExtras>("fantasy_home_extras")] as const;
    },
    "home",
    refresh,
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const [home, market, extras] = data;
  const look = lookup(market);
  const captain = home.squad ? look.players.get(home.squad.captain) : undefined;

  /** Joins or starts something, says so and shows the new state. No squad yet: off to the builder. */
  async function act(fn: string, done: string) {
    setBusy(true);
    try {
      await arenaRpc(fn);
      toast.success(done);
      reload();
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
      if ((e as { message?: string }).message === "no_squad")
        void navigate({ to: "/fantasy-arena/play/squad" });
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
          className="arena-in flex items-center justify-between gap-3 rounded-3xl border border-primary/50 bg-card p-5"
        >
          <span className="space-y-2">
            <LiveTag minute={r.minute ?? 0} />
            <span className="block font-display text-lg font-extrabold">{roundName(r)}</span>
          </span>
          <span className="flex items-center gap-1 text-sm font-bold text-primary">
            {t("home.watch")} <ChevronRight className="size-4" aria-hidden />
          </span>
        </Link>
      ))}

      {extras.cup.live && (
        <Link
          to="/fantasy-arena/play/cup"
          search={{ id: extras.cup.live }}
          className="arena-in flex items-center justify-between gap-3 rounded-3xl border border-[var(--arena-gold)]/50 bg-card p-5"
        >
          <span className="font-display text-lg font-extrabold">{t("cup.playing")}</span>
          <span className="flex items-center gap-1 text-sm font-bold text-primary">
            {t("home.watch")} <ChevronRight className="size-4" aria-hidden />
          </span>
        </Link>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[440px_1fr] lg:items-start">
        <section aria-labelledby="arena-five" className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <h1 id="arena-five" className="font-display text-[28px] font-black tracking-[-0.03em]">
              {home.squad ? t("home.five", { name: home.name }) : t("home.start")}
            </h1>
            {home.season && (
              <p className="text-right leading-none">
                <span className="block font-display text-4xl font-black tracking-tight text-primary tnum">
                  {home.season.points}
                </span>
                <span className="text-[13px] text-muted-foreground">{t("home.seasonPoints")}</span>
              </p>
            )}
          </div>
          {!home.squad && (
            <p className="text-[15px] text-muted-foreground">{t("home.startBody")}</p>
          )}
          <Pitch
            spots={toSpots(home.squad?.players ?? [], look)}
            captain={home.squad?.captain ?? null}
            look={look}
            tag={(p) => p.last ?? ""}
            onEmpty={
              home.squad ? undefined : () => void navigate({ to: "/fantasy-arena/play/squad" })
            }
          />
          {captain && (
            <p className="text-center text-sm text-muted-foreground">
              {t("home.captainLine", { player: surname(captain) })}
            </p>
          )}
          <Link to="/fantasy-arena/play/squad" className={cn(bigButton, "!w-full")}>
            {home.squad ? t("home.change") : t("home.build")}
          </Link>
        </section>

        <div className="space-y-5">
          {home.next && (
            <section className={cn(panel, "space-y-4")} aria-labelledby="arena-next">
              <div>
                <h2 id="arena-next" className={h2}>
                  {t("home.next", { number: home.next.number })}
                </h2>
                <p className="mt-1 text-[15px] text-muted-foreground">
                  {t(home.squad ? "home.locks" : "home.locksNoSquad", {
                    when: when(home.next.locks_at),
                  })}
                </p>
              </div>
              <ul className="space-y-2">
                {home.next.fixtures.map((f) => (
                  <li
                    key={f.home}
                    className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl bg-muted px-3 py-2 text-sm font-semibold"
                  >
                    <span className="flex items-center justify-end gap-2 text-right">
                      {look.clubs.get(f.home)?.name}{" "}
                      <Crest club={look.clubs.get(f.home)} className="h-10" />
                    </span>
                    <span className="text-xs text-muted-foreground">{t("round.versus")}</span>
                    <span className="flex items-center gap-2">
                      <Crest club={look.clubs.get(f.away)} className="h-10" />{" "}
                      {look.clubs.get(f.away)?.name}
                    </span>
                  </li>
                ))}
              </ul>
              <Link to="/fantasy-arena/play/table" className={quietButton}>
                {home.season
                  ? t("home.rank", { rank: home.season.rank, count: home.season.of })
                  : t("home.seeTable")}
              </Link>
            </section>
          )}

          <section
            className={cn(panel, "grid grid-cols-1 gap-4 sm:grid-cols-[170px_1fr] sm:items-center")}
            aria-labelledby="arena-sprint"
          >
            <img
              src="/fantasy/contest-arena-sprints.webp"
              alt=""
              width={485}
              height={365}
              className="mx-auto h-auto w-[200px] sm:w-full"
            />
            <div className="space-y-3">
              <h2 id="arena-sprint" className={h2}>
                {t("sprint.title")}
              </h2>
              <p className="text-[15px] text-muted-foreground">{t("sprint.body")}</p>
              <p className="text-sm font-semibold">
                {t("sprint.next", { when: when(home.sprint.locks_at) })}
                {home.sprint.entries > 0 && (
                  <span className="text-muted-foreground">
                    {" "}
                    · {t("sprint.entries", { count: home.sprint.entries })}
                  </span>
                )}
              </p>
              {home.sprint.entered && home.sprint.id ? (
                <Link
                  to="/fantasy-arena/play/round/$roundId"
                  params={{ roundId: home.sprint.id }}
                  className={quietButton}
                >
                  {t("sprint.in")}
                </Link>
              ) : !contests.sprints ? (
                <p className="text-[15px] font-semibold text-muted-foreground">{t("contestOff")}</p>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  className={bigButton}
                  onClick={() => void act("fantasy_join_sprint", t("sprint.joined"))}
                >
                  {t("sprint.join")}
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
            </div>
          </section>

          <section
            className={cn(panel, "grid grid-cols-1 gap-4 sm:grid-cols-[170px_1fr] sm:items-center")}
            aria-labelledby="arena-cup"
          >
            <img
              src="/fantasy/cup-kasi-knockout.webp"
              alt=""
              width={460}
              height={380}
              className="mx-auto h-auto w-[200px] sm:w-full"
            />
            <div className="space-y-3">
              <h2 id="arena-cup" className={h2}>
                Kasi Knockout Cup
              </h2>
              <p className="text-[15px] text-muted-foreground">{t("cup.body")}</p>
              <p className="text-sm font-semibold">
                {t("cup.starts", { when: when(extras.cup.starts_at) })}
                {extras.cup.entries > 0 && (
                  <span className="text-muted-foreground">
                    {" "}
                    · {t("cup.entries", { count: extras.cup.entries })}
                  </span>
                )}
              </p>
              {extras.cup.entered && extras.cup.id ? (
                <Link
                  to="/fantasy-arena/play/cup"
                  search={{ id: extras.cup.id }}
                  className={quietButton}
                >
                  {t("cup.in")}
                </Link>
              ) : !contests.cups ? (
                <p className="text-[15px] font-semibold text-muted-foreground">{t("contestOff")}</p>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  className={bigButton}
                  onClick={() => void act("fantasy_join_cup", t("cup.joined"))}
                >
                  {t("cup.join")}
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  className={cn(quietButton, "w-full")}
                  onClick={() => void act("fantasy_admin_quick_cup", t("cup.quickDone"))}
                >
                  {t("cup.quick")}
                </button>
              )}
            </div>
          </section>

          {home.recent.length > 0 && (
            <section className={cn(panel, "space-y-3")} aria-labelledby="arena-recent">
              <h2 id="arena-recent" className={h2}>
                {t("home.recent")}
              </h2>
              <ul className="divide-y divide-border">
                {home.recent.map((r) => (
                  <li key={r.id}>
                    <Link
                      to="/fantasy-arena/play/round/$roundId"
                      params={{ roundId: r.id }}
                      className="flex min-h-12 items-center justify-between gap-3 py-2 text-[15px]"
                    >
                      <span className="font-semibold">{roundName(r)}</span>
                      <span className="flex items-center gap-3">
                        <span className="text-sm text-muted-foreground">
                          {t("home.placed", { rank: r.rank, count: r.of })}
                        </span>
                        <span className="font-display text-lg font-black text-primary tnum">
                          {r.points}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(pilot.story || pilot.faceoff) && (
            <Link
              to="/fantasy-arena/play/how"
              className="flex min-h-14 items-center justify-between gap-3 rounded-[20px] bg-card px-5 font-semibold transition-colors hover:bg-muted"
            >
              {t("home.howLink")} <ChevronRight className="size-5" aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
