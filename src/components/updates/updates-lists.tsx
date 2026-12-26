import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  Clapperboard,
  CalendarDays,
  Flag,
  Goal,
  Handshake,
  Layers,
  ListChecks,
  MessageCircle,
  Scale,
  ScanSearch,
  ShieldCheck,
  Swords,
  Target,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { useArenaSportNames } from "@/components/updates/arena-sport-names";
import { trackEvent } from "@/lib/analytics";
import type { ArenaExtra } from "@/lib/arena-showcase";
import type { ArenaSport } from "@/lib/fantasy-rules";
import { formatDayMonth } from "@/lib/format";
import type { MarketFeature } from "@/lib/market/api";
import {
  comingUpdates,
  destinationOf,
  liveUpdates,
  onNow,
  type ComingUpdate,
  type LiveKey,
} from "@/lib/puntr-updates";
import { cn } from "@/lib/utils";

const LIVE_ICON: Record<LiveKey, LucideIcon> = {
  simpleScore: Target,
  fantasyArena: Swords,
  arenaStory: Clapperboard,
  arenaFaceoff: Handshake,
  arenaCards: Layers,
  marketMoves: ArrowRightLeft,
  beatTheMarket: Goal,
  puntrVMarket: Scale,
  messages: MessageCircle,
  duelPreview: ScanSearch,
  oddsFilledIn: ShieldCheck,
  quickPicks: ListChecks,
  pools: Users,
  magazine: BookOpen,
  moreLeagues: Flag,
  pslHub: Trophy,
};

const opened = (place: "home" | "roadmap", destination: string) =>
  place === "home"
    ? trackEvent("home_feature_card_clicked", { destination })
    : trackEvent("roadmap_link_clicked", { destination });

/** Cards for what members can use today, newest first. */
export function NewOnPuntr({
  now,
  arena,
  extras,
  market,
  place,
  limit,
  className,
}: {
  now: number;
  /** The Arena sports members can play (`openArenaSports()`). */
  arena: readonly ArenaSport[];
  /** What else in the Arena is open to them (`openArenaExtras()`). */
  extras: readonly ArenaExtra[];
  /** The market features open to every member (`openMarketFeatures()`). */
  market: readonly MarketFeature[];
  place: "home" | "roadmap";
  limit?: number;
  className?: string;
}) {
  const { t } = useTranslation("updates");
  const sports = useArenaSportNames(arena);
  return (
    <ul className={cn("grid gap-3 sm:grid-cols-2", className)}>
      {liveUpdates(now, arena, extras, market)
        .slice(0, limit)
        .map((u) => {
          const Icon = LIVE_ICON[u.key];
          return (
            <li key={u.key}>
              <Link
                to={u.to as never}
                onClick={() => opened(place, destinationOf(u.key))}
                className="card-surface card-interactive flex h-full gap-3 p-4"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-base font-extrabold leading-snug">
                    {t(`live.${u.key}.title`)}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                    {t(`live.${u.key}.body`, { sports })}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
    </ul>
  );
}

/** "26 Dec to 7 Jan", "Until 3 Jan", "31 Dec" or the item's own words. */
function WhenLabel({ item, now }: { item: ComingUpdate; now: number }) {
  const { t } = useTranslation("updates");
  const from = formatDayMonth(item.from);
  const to = formatDayMonth(item.until);
  if (item.when === "own") return <>{t(`coming.${item.key}.when`)}</>;
  if (item.when === "lastDay") return <>{t("when.lastDay", { to })}</>;
  if (item.when === "on") return <>{from}</>;
  return <>{onNow(item, now) ? t("when.now", { to }) : t("when.range", { from, to })}</>;
}

/** Dated items, soonest first. Sits on a `stage`; items that are over leave by themselves. */
export function ComingUp({
  now,
  arena,
  place,
  limit,
  wide = false,
}: {
  now: number;
  /** The Arena sports members can play (`openArenaSports()`). */
  arena: readonly ArenaSport[];
  place: "home" | "roadmap";
  limit?: number;
  /** Two columns on wide screens (the roadmap). */
  wide?: boolean;
}) {
  const { t } = useTranslation("updates");
  return (
    <ol className={cn("grid gap-2", wide && "md:grid-cols-2")}>
      {comingUpdates(now, arena)
        .slice(0, limit)
        .map((u) => (
          <li key={u.key}>
            <Link
              to={u.to as never}
              onClick={() => opened(place, destinationOf(u.key))}
              className="group flex h-full items-start gap-3 rounded-2xl bg-pitch-raised p-4 transition-colors hover:bg-accent"
            >
              <CalendarDays className="mt-0.5 size-5 shrink-0 text-volt" aria-hidden />
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block text-[13px] font-bold tnum",
                    onNow(u, now) ? "text-volt" : "text-pitch-muted",
                  )}
                >
                  <WhenLabel item={u} now={now} />
                </span>
                <span className="mt-0.5 block font-display text-base font-extrabold leading-snug text-white">
                  {t(`coming.${u.key}.title`)}
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-pitch-muted">
                  {t(`coming.${u.key}.body`)}
                </span>
              </span>
              <ArrowRight
                className="mt-0.5 size-4 shrink-0 text-pitch-muted transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          </li>
        ))}
    </ol>
  );
}
