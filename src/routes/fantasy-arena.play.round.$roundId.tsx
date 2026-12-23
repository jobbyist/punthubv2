import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  ArenaFailed,
  ArenaLoading,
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
import {
  fetchMarket,
  lookup,
  readArena,
  roundRefresh,
  surname,
  useArena,
  type ArenaRound,
  type Lookup,
} from "@/lib/fantasy-arena";
import { CAPTAIN_MULTIPLIER, FEED_EVENTS } from "@/lib/fantasy-rules";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/round/$roundId")({
  component: RoundPage,
});

const h2 = "font-display text-xl font-extrabold tracking-tight";

function RoundPage() {
  const { t } = useTranslation("fantasy-arena");
  const { roundId } = Route.useParams();
  const when = useWhen();
  const roundName = useRoundName();
  const [open, setOpen] = useState<string | null>(null);
  const { data, failed, stale, reload } = useArena(
    () =>
      Promise.all([readArena<ArenaRound>("fantasy_round", { p_round: roundId }), fetchMarket()]),
    roundId,
    ([r]) => roundRefresh(r),
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const [round, market] = data;
  const look = lookup(market);
  const started = round.minute !== null;
  const mine = round.table.find((r) => r.me);
  const pointsOf = (slug: string, captain: string) =>
    (round.player_points[slug] ?? 0) * (slug === captain ? CAPTAIN_MULTIPLIER : 1);

  return (
    <div className="space-y-5">
      {stale && <StaleNote />}
      <header className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          {!started ? (
            <p className="text-sm text-muted-foreground">
              {t("round.starts", { when: when(round.locks_at) })}
            </p>
          ) : round.status === "final" ? (
            <p className="text-sm font-semibold text-muted-foreground">{t("round.final")}</p>
          ) : (
            <LiveTag minute={round.minute ?? 0} />
          )}
          <h1 className="font-display text-[28px] font-black leading-tight tracking-[-0.03em]">
            {roundName(round)}
          </h1>
        </div>
        {mine && (
          <p className="text-right leading-none" aria-live="polite">
            <span
              key={mine.points}
              className="arena-pop block font-display text-[46px] font-black leading-[.95] tracking-[-0.04em] text-primary tnum"
            >
              {mine.points}
            </span>
            <span className="text-[13px] text-muted-foreground">
              {t(round.status === "final" ? "round.yourPoints" : "round.pointsSoFar")}
            </span>
          </p>
        )}
      </header>

      <ul className="grid gap-2.5 sm:grid-cols-3">
        {round.fixtures.map((f) => (
          <li
            key={f.home}
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-3xl bg-card px-3 py-4 text-center"
          >
            <Crest club={look.clubs.get(f.home)} className="mx-auto h-16" />
            {f.home_score === null ? (
              <span className="px-2 text-sm font-semibold text-muted-foreground">
                {t("round.versus")}
              </span>
            ) : (
              <span className="whitespace-nowrap font-display text-[28px] font-black tnum">
                {f.home_score} - {f.away_score}
              </span>
            )}
            <Crest club={look.clubs.get(f.away)} className="mx-auto h-16" />
          </li>
        ))}
      </ul>

      {!started ? (
        <section className={cn(panel, "space-y-3")}>
          <h2 className={h2}>{t("round.lockedUntil")}</h2>
          <p className="text-[15px] text-muted-foreground">{t("round.lockedUntilBody")}</p>
          <p className="text-sm font-semibold">{t("round.entries", { count: round.entries })}</p>
          <Link to="/fantasy-arena/play/squad" className={quietButton}>
            {t("home.change")}
          </Link>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[440px_1fr] lg:items-start">
          <section className="space-y-3" aria-label={t("round.yourFive")}>
            {mine ? (
              <Pitch
                spots={toSpots(mine.players, look)}
                captain={mine.captain}
                look={look}
                tag={(p) => pointsOf(p.slug, mine.captain)}
              />
            ) : (
              <p className={cn(panel, "text-[15px] text-muted-foreground")}>{t("round.notIn")}</p>
            )}
            {round.status !== "final" && (
              <p className="text-center text-sm text-muted-foreground">{t("round.provisional")}</p>
            )}
          </section>

          <div className="space-y-5">
            <section className={cn(panel, "space-y-3")} aria-labelledby="round-table">
              <h2 id="round-table" className={h2}>
                {t("round.table")}
              </h2>
              <ol className="space-y-1.5">
                {round.table.map((r) => {
                  const id = `${r.house ?? "m"}-${r.name}-${r.players.join()}`;
                  const expanded = open === id;
                  return (
                    <li key={id} className={cn("rounded-2xl", r.me ? "bg-primary/15" : "bg-muted")}>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setOpen(expanded ? null : id)}
                        className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left"
                      >
                        <span className="w-6 text-center font-display font-black tnum">
                          {r.rank}
                        </span>
                        <span className="min-w-0 flex-1 text-[15px] font-semibold">
                          <span className="block truncate">
                            {t(r.house ? "round.houseFive" : "home.five", { name: r.name })}
                          </span>
                          {(r.house || r.me) && (
                            <span
                              className={cn(
                                "block text-xs",
                                r.me
                                  ? "font-bold text-primary"
                                  : "font-normal text-muted-foreground",
                              )}
                            >
                              {t(r.me ? "round.you" : "round.house")}
                            </span>
                          )}
                        </span>
                        <span className="font-display text-lg font-black tnum">{r.points}</span>
                        <ChevronDown
                          className={cn(
                            "size-4 transition-transform motion-reduce:transition-none",
                            expanded && "rotate-180",
                          )}
                          aria-hidden
                        />
                      </button>
                      {expanded && (
                        <ul className="grid gap-1 px-4 pb-3 pl-12 text-sm">
                          {r.players.map((slug) => (
                            <li key={slug} className="flex justify-between gap-3">
                              <span>
                                {look.players.get(slug)?.name}
                                {slug === r.captain && (
                                  <span className="ml-2 text-xs font-bold text-[var(--arena-gold)]">
                                    {t("captain.long")}
                                  </span>
                                )}
                              </span>
                              <span className="font-bold tnum">{pointsOf(slug, r.captain)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
            <Feed round={round} look={look} mine={mine?.players ?? []} />
          </div>
        </div>
      )}
    </div>
  );
}

/** What happened, newest first. Your own players stand out. */
function Feed({ round, look, mine }: { round: ArenaRound; look: Lookup; mine: string[] }) {
  const { t } = useTranslation("fantasy-arena");
  const [onlyMine, setOnlyMine] = useState(false);
  const events = round.fixtures
    .flatMap((f) => (f.events ?? []).map((e, i) => ({ ...e, key: `${f.home}-${i}` })))
    // A clean sheet is five or more identical lines, so only your own players' ones are listed.
    .filter(
      (e) =>
        FEED_EVENTS.includes(e.t) && (mine.includes(e.p) || (!onlyMine && e.t !== "clean_sheet")),
    )
    .sort((a, b) => b.m - a.m);
  return (
    <section className={cn(panel, "space-y-3")} aria-labelledby="round-feed">
      <div className="flex items-center justify-between gap-3">
        <h2 id="round-feed" className={h2}>
          {t("round.feed")}
        </h2>
        {mine.length > 0 && (
          <button
            type="button"
            aria-pressed={onlyMine}
            onClick={() => setOnlyMine((v) => !v)}
            className={cn(
              "min-h-11 rounded-full px-4 text-sm font-semibold",
              onlyMine ? "bg-primary text-primary-foreground" : "bg-muted",
            )}
          >
            {t("round.onlyMine")}
          </button>
        )}
      </div>
      {events.length === 0 ? (
        <p className="text-[15px] text-muted-foreground">{t("round.quiet")}</p>
      ) : (
        <ol className="max-h-[520px] space-y-1 overflow-y-auto pr-1">
          {events.map((e) => {
            const p = look.players.get(e.p);
            const own = mine.includes(e.p);
            return (
              <li
                key={e.key}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-3 py-2 text-[15px]",
                  own && "bg-primary/15",
                )}
              >
                <span className="w-9 shrink-0 text-sm font-bold text-muted-foreground tnum">
                  {e.m}'
                </span>
                <Crest club={look.clubs.get(e.c)} className="h-7" />
                <span className="min-w-0 flex-1">
                  {t(`event.${e.t}`, { player: p ? surname(p) : "" })}
                </span>
                {e.v !== 0 && (
                  <span
                    className={cn(
                      "font-display font-black tnum",
                      e.v > 0 ? "text-primary" : "text-[var(--arena-gold)]",
                    )}
                  >
                    {e.v > 0 ? `+${e.v}` : e.v}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
