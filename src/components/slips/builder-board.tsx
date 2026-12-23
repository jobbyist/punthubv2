import { ChevronUp } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { CompetitionBadge } from "@/components/match/competition-badge";
import { FilterChips } from "@/components/match/filter-chips";
import { OddsSourceTag } from "@/components/odds/odds-source";
import { SlipPanel } from "@/components/slips/slip-panel";
import { TeamLogo } from "@/components/team-logo";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useAsync } from "@/hooks/use-async";
import { useBetslip } from "@/hooks/use-betslip";
import { fetchUpcomingFixtures, type UpcomingFixture } from "@/lib/fixtures";
import { formatShortDay, formatTime, odds as formatOdds, saDayKey } from "@/lib/format";
import { priceOf, sourceOf, usePrices } from "@/lib/odds/prices";
import { isPslCompetition } from "@/lib/psl/flags";
import { BUILDER } from "@/lib/slips/builder";
import {
  BUILDER_MARKETS,
  slipTotal,
  togglePick,
  toPick,
  type SlipPick,
} from "@/lib/slips/builder-state";
import { SELECTIONS, type SlipMarket } from "@/lib/slips/parse";
import { cn } from "@/lib/utils";

const PAGE = 12;

/**
 * The Betslip Builder: matches with odds on the left, the slip on the right (a bottom sheet on phones).
 * `stacked` always puts the slip under the matches, for use inside a sheet.
 */
export function BuilderBoard({
  fixtureId,
  stacked = false,
}: {
  /** Shown first, whatever the filters say. */
  fixtureId?: string | undefined;
  stacked?: boolean;
}) {
  const { t } = useTranslation("slips");
  const list = useAsync(() => fetchUpcomingFixtures({ sport: "soccer", days: 10, limit: 200 }), []);
  const [picks, setPicks] = useBetslip();
  const [market, setMarket] = useState<SlipMarket>("1X2");
  const [day, setDay] = useState("all");
  const [league, setLeague] = useState("all");
  const [shown, setShown] = useState(stacked ? 4 : PAGE);
  const [sheet, setSheet] = useState(false);

  const open = useMemo(
    () =>
      (list.data ?? []).filter(
        (f) => f.status === "scheduled" && Date.parse(f.kickoff_at) > Date.now(),
      ),
    [list.data],
  );
  const days = useMemo(
    () =>
      [...new Map(open.map((f) => [saDayKey(f.kickoff_at), f.kickoff_at])).entries()].slice(0, 7),
    [open],
  );
  const leagues = useMemo(() => {
    const count = new Map<string, number>();
    for (const f of open) count.set(f.competition, (count.get(f.competition) ?? 0) + 1);
    return [...count.entries()].sort(
      ([a, x], [b, y]) => Number(isPslCompetition(b)) - Number(isPslCompetition(a)) || y - x,
    );
  }, [open]);

  const matching = open.filter(
    (f) =>
      f.id !== fixtureId &&
      (day === "all" || saDayKey(f.kickoff_at) === day) &&
      (league === "all" || f.competition === league),
  );
  const first = open.find((f) => f.id === fixtureId);
  const rows = [...(first ? [first] : []), ...matching.slice(0, shown)];
  // Picked matches first: they count towards the total even when filtered out of view.
  const { boards } = usePrices([...picks.map((p) => p.fixtureId), ...rows.map((f) => f.id)]);
  const label = (p: Pick<SlipPick, "market" | "selection" | "home" | "away">) =>
    p.market === "1X2"
      ? p.selection === "draw"
        ? t("builder.draw")
        : p.selection === "home"
          ? p.home
          : p.away
      : p.market === "BTTS"
        ? `${t("markets.BTTS")}: ${t(`selections.${p.selection}`)}`
        : p.market === "DC"
          ? p.selection === "1X"
            ? t("builder.dc.orDraw", { team: p.home })
            : p.selection === "X2"
              ? t("builder.dc.orDraw", { team: p.away })
              : t("builder.dc.either")
          : t(`builder.goals.${p.selection}`);

  function tap(f: UpcomingFixture, selection: string) {
    const next = togglePick(picks, toPick(f, market, selection));
    const has = picks.some((p) => p.fixtureId === f.id);
    if (!has && next.length === picks.length)
      toast.message(t("builder.full", { max: BUILDER.maxLegs }));
    setPicks(next);
  }

  const total = slipTotal(picks, boards);
  const panel = <SlipPanel picks={picks} boards={boards} onChange={setPicks} label={label} />;
  const heading = t("builder.slip", { count: picks.length, max: BUILDER.maxLegs });

  return (
    <div
      className={cn(
        "grid gap-6",
        !stacked &&
          "lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_26rem]",
      )}
    >
      <div className="min-w-0 space-y-4">
        <div className="space-y-3">
          <FilterChips
            id={stacked ? "builder-market-sheet" : "builder-market"}
            chips={BUILDER_MARKETS.map((m) => ({ key: m, label: t(`markets.${m}`) }))}
            active={market}
            onSelect={(k) => setMarket(k as SlipMarket)}
            label={t("builder.markets")}
          />
          <div className="flex gap-2">
            <Select
              label={t("builder.days")}
              value={day}
              onChange={(v) => (setDay(v), setShown(PAGE))}
            >
              <option value="all">{t("builder.allDays")}</option>
              {days.map(([k, at]) => (
                <option key={k} value={k}>
                  {formatShortDay(at)}
                </option>
              ))}
            </Select>
            <Select
              label={t("builder.leagues")}
              value={league}
              onChange={(v) => (setLeague(v), setShown(PAGE))}
            >
              <option value="all">{t("builder.allLeagues")}</option>
              {leagues.map(([name, n]) => (
                <option key={name} value={name}>
                  {name} ({n})
                </option>
              ))}
            </Select>
          </div>
        </div>

        {list.loading && (
          <div className="space-y-3" aria-busy="true" aria-label={t("builder.loading")}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-36 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        )}
        {!list.loading && !rows.length && (
          <p className="rounded-2xl bg-card p-6 text-sm text-muted-foreground">
            {open.length ? t("builder.noMatch") : t("builder.noFixtures")}
          </p>
        )}

        <ul className="space-y-3">
          {rows.map((f) => {
            const board = boards?.[f.id];
            const mine = picks.find((p) => p.fixtureId === f.id);
            return (
              <li
                key={f.id}
                className={cn(
                  "rounded-2xl bg-card p-4 transition-shadow",
                  mine && "ring-2 ring-primary",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground">
                    <CompetitionBadge name={f.competition} showName={false} />
                    <span className="min-w-0 truncate">{f.competition}</span>
                  </span>
                  <span className="shrink-0 text-[13px] text-muted-foreground tnum">
                    {formatShortDay(f.kickoff_at)}, {formatTime(f.kickoff_at)}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <span className="flex shrink-0 -space-x-2">
                    <TeamLogo team={f.home} size="sm" />
                    <TeamLogo team={f.away} size="sm" />
                  </span>
                  <h3 className="min-w-0 text-base font-bold leading-tight">
                    {f.home} v {f.away}
                  </h3>
                </div>
                <div
                  role="group"
                  aria-label={`${f.home} v ${f.away}, ${t(`markets.${market}`)}`}
                  className={cn(
                    "mt-3 grid gap-2",
                    SELECTIONS[market].length === 3 ? "grid-cols-3" : "grid-cols-2",
                  )}
                >
                  {SELECTIONS[market].map((s) => {
                    const on = mine?.market === market && mine.selection === s;
                    const price = priceOf(board, market, s);
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={on}
                        onClick={() => tap(f, s)}
                        className={cn(
                          "flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-2 text-center transition-colors",
                          on
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted hover:bg-primary-soft",
                        )}
                      >
                        <span className="line-clamp-2 text-[13px] font-semibold leading-tight">
                          {market === "BTTS"
                            ? t(`selections.${s}`)
                            : label({ market, selection: s, home: f.home, away: f.away })}
                        </span>
                        <span
                          className={cn(
                            "font-display font-extrabold tnum",
                            price ? "text-lg" : "text-xs font-semibold opacity-60",
                          )}
                        >
                          {price ? formatOdds(price) : boards ? t("builder.noPrice") : "…"}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {(board || mine) && (
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {board ? <OddsSourceTag source={sourceOf(board, market)} /> : <span />}
                    {mine && mine.market !== market && (
                      <span className="text-right text-[13px] font-semibold text-primary">
                        {t("builder.yourPick", { pick: label(mine) })}
                      </span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {matching.length > shown && (
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE)}
            className="h-12 w-full rounded-2xl bg-card text-sm font-bold hover:bg-primary-soft"
          >
            {t("builder.more")}
          </button>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("odds.note")}
        </p>
      </div>

      <section
        aria-labelledby={stacked ? "slip-heading-sheet" : "slip-heading"}
        className={cn(
          "stage rounded-[1.75rem] p-5",
          !stacked &&
            "hidden lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto",
        )}
      >
        <SlipHeading
          id={stacked ? "slip-heading-sheet" : "slip-heading"}
          text={heading}
          {...(picks.length ? { onClear: () => setPicks([]) } : {})}
        />
        {panel}
      </section>

      {!stacked && (
        <>
          <MotionConfig reducedMotion="user">
            <AnimatePresence>
              {picks.length > 0 && !sheet && (
                <motion.button
                  type="button"
                  onClick={() => setSheet(true)}
                  initial={{ y: 80, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 80, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="stage fixed inset-x-4 bottom-[calc(6.25rem+env(safe-area-inset-bottom))] z-40 flex min-h-16 items-center justify-between gap-3 rounded-2xl px-4 py-2 text-left shadow-lift ring-1 ring-pitch-line lg:hidden"
                >
                  <span className="min-w-0">
                    <span className="block font-display text-base font-extrabold">{heading}</span>
                    <span className="block text-[13px] text-pitch-muted">
                      {total
                        ? `${t("builder.combined")} ${formatOdds(total.odds)}`
                        : t("builder.view")}
                    </span>
                  </span>
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-volt text-volt-ink">
                    <ChevronUp className="size-5" aria-hidden />
                    <span className="sr-only">{t("builder.view")}</span>
                  </span>
                </motion.button>
              )}
            </AnimatePresence>
          </MotionConfig>
          <Drawer open={sheet} onOpenChange={setSheet}>
            <DrawerContent className="stage z-[70] mx-auto bg-pitch max-h-[90dvh] w-full max-w-xl border-0">
              <DrawerHeader className="px-5 pb-2 pt-4 text-left">
                <DrawerTitle className="font-display text-2xl font-extrabold">
                  {heading}
                </DrawerTitle>
                <DrawerDescription className="sr-only">{t("builder.lead")}</DrawerDescription>
              </DrawerHeader>
              <div className="overflow-y-auto px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
                {panel}
              </div>
            </DrawerContent>
          </Drawer>
        </>
      )}
    </div>
  );
}

function SlipHeading({ id, text, onClear }: { id: string; text: string; onClear?: () => void }) {
  const { t } = useTranslation("slips");
  return (
    <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
      <h2 id={id} className="font-display text-xl font-extrabold text-ink-foreground tnum">
        {text}
      </h2>
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="min-h-11 text-[13px] font-semibold text-pitch-muted hover:text-ink-foreground"
        >
          {t("builder.clear")}
        </button>
      )}
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="min-w-0 flex-1 sm:max-w-60">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full truncate rounded-xl border border-input bg-card px-3 text-sm font-semibold"
      >
        {children}
      </select>
    </label>
  );
}
