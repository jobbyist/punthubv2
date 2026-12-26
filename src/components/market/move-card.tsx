import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { MoveTag, MoveTrack, useOutcome } from "@/components/market/parts";
import { TeamLogo } from "@/components/team-logo";
import { Button } from "@/components/ui/button";
import { formatShortDay, formatTime } from "@/lib/format";
import { crowdTop, type Move } from "@/lib/market/moves";

function Cell({ label, value, note }: { label: ReactNode; value: ReactNode; note: ReactNode }) {
  return (
    <div className="min-w-0 flex-1 space-y-0.5 rounded-2xl bg-muted/60 px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">{label}</p>
      <p className="font-display text-base font-extrabold leading-tight tnum">{value}</p>
      <p className="text-xs leading-snug text-muted-foreground">{note}</p>
    </div>
  );
}

/** One match that has moved: the shift, then what Puntr's own model and the community say about the same match. */
export function MoveCard({ move }: { move: Move }) {
  const { t } = useTranslation("market");
  const outcome = useOutcome();
  const { match, side } = move;
  const crowd = crowdTop(match.crowd);
  const who = t("moves.card.members", { count: match.crowd.members });
  const ai = t("moves.card.ai", { count: match.crowd.ai });
  return (
    <article className="flex flex-col gap-4 rounded-[1.375rem] bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
        <span className="truncate">{match.competition}</span>
        <span className="shrink-0 font-semibold tnum">
          {formatShortDay(match.kickoff_at)}, {formatTime(match.kickoff_at)}
        </span>
      </div>
      <h3 className="flex items-center gap-2.5 text-[17px] leading-tight">
        <TeamLogo team={match.home} sport="soccer" size="lg" />
        <TeamLogo team={match.away} sport="soccer" size="lg" />
        <span className="ml-1 min-w-0">
          {match.home} v {match.away}
        </span>
      </h3>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 text-[15px] font-semibold leading-snug">
            {outcome(match, side)}
          </span>
          <MoveTag points={move.points} />
        </div>
        <MoveTrack was={move.was} now={move.now} own={move.own} />
        <div className="flex justify-between text-sm text-muted-foreground tnum">
          <span>{t("moves.card.was", { value: move.was })}</span>
          <span className="font-bold text-foreground">
            {t("moves.card.now", { value: move.now })}
          </span>
        </div>
      </div>
      <div className="flex gap-2">
        <Cell
          label={
            <>
              <span className="h-3.5 w-1 rounded-full bg-foreground" aria-hidden="true" />
              {t("moves.card.own")}
            </>
          }
          value={move.own === null ? t("moves.card.ownMissing") : `${move.own}%`}
          note={move.own === null ? t("moves.card.ownNone") : t("moves.card.ownNote")}
        />
        {crowd ? (
          <Cell
            label={t("moves.card.community")}
            value={
              crowd.side
                ? t("moves.card.picks", { picks: crowd.picks, total: crowd.total })
                : t("moves.card.level")
            }
            note={
              <>
                {crowd.side && `${t("moves.card.for", { what: outcome(match, crowd.side) })}. `}
                {who}, {ai}
              </>
            }
          />
        ) : (
          <Cell
            label={t("moves.card.community")}
            value={t("moves.card.noPicks")}
            note={t("moves.card.beFirst")}
          />
        )}
      </div>
      <div className="mt-auto flex gap-2">
        <Button asChild className="flex-1 px-3">
          <Link to="/match/$fixtureId" params={{ fixtureId: match.id }} hash="pick">
            {t("moves.card.pick")}
          </Link>
        </Button>
        <Button asChild variant="outline" className="flex-1 px-3">
          <Link to="/match/$fixtureId" params={{ fixtureId: match.id }}>
            {t("moves.card.match")}
          </Link>
        </Button>
      </div>
    </article>
  );
}
