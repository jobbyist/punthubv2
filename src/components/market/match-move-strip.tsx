import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { MoveTrack, useOutcome } from "@/components/market/parts";
import { PolymarketMark } from "@/components/odds/odds-source";
import { useAsync } from "@/hooks/use-async";
import { fetchMoves, useMarketAccess } from "@/lib/market/api";
import { MOVE_FROM, moveOf } from "@/lib/market/moves";

/** On the match page, above the picker: how this match has moved since prices opened. Nothing when it hasn't. */
export function MatchMoveStrip({ fixtureId }: { fixtureId: string }) {
  const { t } = useTranslation("market");
  const outcome = useOutcome();
  const access = useMarketAccess();
  const on = access?.open.includes("market_moves") ?? false;
  const { data } = useAsync(() => (on ? fetchMoves(access) : Promise.resolve([])), [on]);
  const match = (data?.find((m) => m.id === fixtureId) ?? data?.[0]);
  const move = match ? moveOf(match, "open", Date.now()) : null;
  if (!move || Math.abs(move.points) < MOVE_FROM) return null;
  const what = outcome(move.match, move.side);
  return (
    <section className="space-y-2 rounded-[1.375rem] bg-card p-4 sm:p-5">
      <h2 className="flex items-start justify-between gap-3 text-[15px] leading-snug">
        {move.points > 0
          ? t("moves.strip.up", { what, count: move.points })
          : t("moves.strip.down", { what, count: -move.points })}
        <PolymarketMark />
      </h2>
      <MoveTrack was={move.was} now={move.now} own={move.own} />
      <p className="flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted-foreground tnum">
        {t("moves.strip.line", { was: move.was, now: move.now })}
        <Link
          to="/market-moves"
          className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline"
        >
          {t("moves.strip.all")} <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      </p>
    </section>
  );
}
