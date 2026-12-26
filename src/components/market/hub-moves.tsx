import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { MarketMovesLogo } from "@/components/feature/feature-logo";
import { MoveTrack, useOutcome } from "@/components/market/parts";
import { useAsync } from "@/hooks/use-async";
import { fetchMoves, useMarketAccess } from "@/lib/market/api";
import { listMoves } from "@/lib/market/moves";
import { cn } from "@/lib/utils";

const SHOWN = 2;

/** Matchday Hub card: the two biggest moves right now. Hidden when nothing has moved. */
export function HubMoves({ className }: { className?: string }) {
  const { t } = useTranslation("market");
  const outcome = useOutcome();
  const access = useMarketAccess();
  const on = access?.open.includes("market_moves") ?? false;
  const { data } = useAsync(() => (on ? fetchMoves(access) : Promise.resolve([])), [on]);
  const moves = listMoves(data ?? [], "open", Date.now()).slice(0, SHOWN);
  if (!moves.length) return null;
  return (
    <section
      className={cn("rounded-[1.375rem] bg-card p-4 sm:p-6", className)}
      aria-labelledby="hub-moves"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="hub-moves">
          <MarketMovesLogo />
        </h2>
        <Link
          to="/market-moves"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          {t("moves.hub.all")} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      <ul className="mt-2 grid gap-x-8 sm:grid-cols-2">
        {moves.map((m) => (
          <li key={m.match.id} className="border-t border-border">
            <Link
              to="/match/$fixtureId"
              params={{ fixtureId: m.match.id }}
              className="block space-y-1 py-3"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 text-[15px] font-semibold leading-snug">
                  {outcome(m.match, m.side)}
                </span>
                <span className="shrink-0 font-display text-[15px] font-extrabold tnum">
                  {t("fromTo", { was: m.was, now: m.now })}
                </span>
              </span>
              <span className="block text-[13px] text-muted-foreground">
                {m.match.home} v {m.match.away}
              </span>
              <MoveTrack was={m.was} now={m.now} />
            </Link>
          </li>
        ))}
      </ul>
      <p className="border-t border-border pt-3 text-[13px] text-muted-foreground">
        {t("sourceText")}
      </p>
    </section>
  );
}
