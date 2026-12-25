import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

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
import { sportSearch, useMoment } from "@/components/fantasy-arena/arena-sport";
import { arenaRpc } from "@/lib/fantasy-access";
import {
  arenaErrorKey,
  arenaScore,
  fetchMarket,
  lookup,
  readArena,
  REPORT_LENGTH,
  roundRefresh,
  surname,
  useArena,
  type ArenaRound,
  type Lookup,
} from "@/lib/fantasy-arena";
import { CAPTAIN_MULTIPLIER, SPORT_FEED } from "@/lib/fantasy-rules";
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
    async () => {
      const round = await readArena<ArenaRound>("fantasy_round", { p_round: roundId });
      return [round, await fetchMarket(round.sport)] as const;
    },
    roundId,
    ([r]) => roundRefresh(r),
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const [round, market] = data;
  const sport = round.sport ?? "soccer";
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
            <LiveTag minute={round.minute ?? 0} sport={sport} />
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
              {arenaScore(mine.points, sport)}
            </span>
            <span className="text-[13px] text-muted-foreground">
              {t(round.status === "final" ? "round.yourPoints" : "round.pointsSoFar")}
            </span>
            {Boolean(mine.bonus) && (
              <span className="mt-1.5 block text-[13px] font-semibold text-primary">
                {t("cards.bonus", { points: mine.bonus })}
              </span>
            )}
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
          <Link to="/fantasy-arena/play/squad" search={sportSearch(sport)} className={quietButton}>
            {t("home.change")}
          </Link>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[440px_1fr] lg:items-start">
          <section className="space-y-3" aria-label={t("round.yourFive")}>
            {mine ? (
              <Pitch
                sport={sport}
                spots={toSpots(mine.players, look, sport)}
                captain={mine.captain}
                look={look}
                tag={(p) => arenaScore(pointsOf(p.slug, mine.captain), sport)}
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
                        <span className="font-display text-lg font-black tnum">
                          {arenaScore(r.points, sport)}
                        </span>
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
                              <span className="font-bold tnum">
                                {arenaScore(pointsOf(slug, r.captain), sport)}
                              </span>
                            </li>
                          ))}
                          {Boolean(r.bonus) && (
                            <li className="flex justify-between gap-3 text-primary">
                              <span>
                                {t("cards.bonusRow")}, {look.players.get(r.card ?? "")?.name}
                              </span>
                              <span className="font-bold tnum">+{r.bonus}</span>
                            </li>
                          )}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
            <Corrections round={round} look={look} />
            <Feed round={round} look={look} mine={mine?.players ?? []} />
            <ReportResult round={round} onSent={reload} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Changes made after the matches, so nobody's points move without an explanation. */
function Corrections({ round, look }: { round: ArenaRound; look: Lookup }) {
  const { t } = useTranslation("fantasy-arena");
  if (round.corrections.length === 0) return null;
  return (
    <section className={cn(panel, "space-y-3")} aria-labelledby="round-corrections">
      <h2 id="round-corrections" className={h2}>
        {t("corrections.title")}
      </h2>
      <p className="text-[15px] text-muted-foreground">{t("corrections.body")}</p>
      <ul className="space-y-2">
        {round.corrections.map((c) => {
          const p = look.players.get(c.event.p);
          return (
            <li key={c.at} className="rounded-2xl bg-muted px-4 py-3 text-[15px]">
              <p className="font-semibold">
                {t(`corrections.${c.action}`, {
                  what: t(`event.${c.event.t}`, { player: p ? surname(p) : "" }),
                })}
              </p>
              <p className="text-sm text-muted-foreground">{c.reason}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A member who played can say a result looks wrong, once, and reads the answer here. */
function ReportResult({ round, onSent }: { round: ArenaRound; onSent: () => void }) {
  const { t } = useTranslation("fantasy-arena");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  if (round.report)
    return (
      <section className={cn(panel, "space-y-2 text-[15px]")} aria-label={t("report.yours")}>
        <h2 className={h2}>{t(`report.status.${round.report.status}`)}</h2>
        <p className="text-muted-foreground">{round.report.message}</p>
        {round.report.reply && <p className="font-semibold">{round.report.reply}</p>}
      </section>
    );
  if (!round.can_report) return null;
  if (!open)
    return (
      <button type="button" className={quietButton} onClick={() => setOpen(true)}>
        {t("report.open")}
      </button>
    );
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await arenaRpc("fantasy_report_round", { p_round: round.id, p_message: text });
      toast.success(t("report.sent"));
      onSent();
    } catch (error) {
      toast.error(t(arenaErrorKey(error)));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={(e) => void send(e)} className={cn(panel, "space-y-3")}>
      <label className="block space-y-2">
        <span className={cn(h2, "block")}>{t("report.title")}</span>
        <span className="block text-[15px] text-muted-foreground">{t("report.body")}</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          minLength={REPORT_LENGTH.min}
          maxLength={REPORT_LENGTH.max}
          required
          rows={3}
          className="w-full rounded-2xl border border-input bg-muted px-4 py-3 text-[15px]"
        />
      </label>
      <button type="submit" disabled={busy} className={quietButton}>
        {t("report.send")}
      </button>
    </form>
  );
}

/** Rugby and basketball rounds have hundreds of plays. This many are listed; "My players" always lists them all. */
const FEED_LENGTH = 80;

/** What happened, newest first. Your own players stand out. */
function Feed({ round, look, mine }: { round: ArenaRound; look: Lookup; mine: string[] }) {
  const { t } = useTranslation("fantasy-arena");
  const sport = round.sport ?? "soccer";
  const moment = useMoment();
  const [onlyMine, setOnlyMine] = useState(false);
  const events = round.fixtures
    .flatMap((f) => (f.events ?? []).map((e, i) => ({ ...e, key: `${f.home}-${i}` })))
    // Clean sheets, and rugby's many substitutions, are only listed for your own players.
    .filter(
      (e) =>
        SPORT_FEED[sport].includes(e.t) &&
        (mine.includes(e.p) ||
          (!onlyMine && e.t !== "clean_sheet" && (sport === "soccer" || e.t !== "off"))),
    )
    .sort((a, b) => b.m - a.m)
    .slice(0, onlyMine || sport === "soccer" ? undefined : FEED_LENGTH);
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
                  {moment(e.m, sport)}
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
