import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Monogram, ProfileLink } from "@/components/leader-board";
import { Button } from "@/components/ui/button";
import { Panel, PanelSkeleton } from "@/components/market/parts";
import { useAsync } from "@/hooks/use-async";
import { fetchBoard, type Board, type BoardRow } from "@/lib/market/api";
import { monthBefore, signedAverage } from "@/lib/market/beat";
import { cn } from "@/lib/utils";

/** The month's board. Members and AI tipsters are two separate lists and never share one. */
export function BeatBoard({ kind, userId }: { kind: "members" | "ai"; userId: string }) {
  const { t, i18n } = useTranslation("market");
  const [last, setLast] = useState(false);
  const { data: current, failed } = useAsync(() => fetchBoard(), [userId]);
  const { data: previous } = useAsync(
    () => (last && current ? fetchBoard(monthBefore(current.month)) : Promise.resolve(null)),
    [last, current?.month],
  );
  const board = last ? previous : current;
  if (failed) return <Panel>{t("error")}</Panel>;
  if (!board) return <PanelSkeleton />;
  const month = new Intl.DateTimeFormat(i18n.language, { month: "long", timeZone: "UTC" }).format(
    new Date(`${board.month}T00:00:00Z`),
  );
  const rows = kind === "members" ? board.members : board.ai;
  return (
    <Panel
      title={t("beat.board.title", { month: month[0]!.toUpperCase() + month.slice(1) })}
      action={
        <Button variant="outline" onClick={() => setLast((v) => !v)}>
          {t(last ? "beat.board.this" : "beat.board.last")}
        </Button>
      }
    >
      {rows.length > 0 ? (
        <Rows rows={rows} kind={kind} userId={userId} />
      ) : kind === "ai" ? (
        <p className="text-[15px] text-muted-foreground">
          {t("beat.board.aiEmpty", { count: board.min_calls })}
        </p>
      ) : (
        <Opening board={board} over={last} />
      )}
      <p className="text-sm text-muted-foreground">
        {t(kind === "members" ? "beat.board.note" : "beat.board.aiNote")}
      </p>
    </Panel>
  );
}

/** The members' board opens at five members with five calls each: an empty table would say nothing. */
function Opening({ board, over }: { board: Board; over: boolean }) {
  const { t } = useTranslation("market");
  if (over)
    return (
      <p className="text-[15px] text-muted-foreground">
        {t("beat.opening.closed", { count: board.min_calls })}
      </p>
    );
  const need = board.min_calls - (board.me?.calls ?? 0);
  return (
    <div className="space-y-3">
      <p className="font-bold">{t("beat.opening.title", { count: board.min_members })}</p>
      <div
        className="flex gap-2"
        role="img"
        aria-label={t("beat.opening.dots", { done: board.qualified, total: board.min_members })}
      >
        {Array.from({ length: board.min_members }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-3 flex-1 rounded-full",
              i < board.qualified ? "bg-primary" : "bg-muted",
            )}
          />
        ))}
      </div>
      <p className="text-[15px] text-muted-foreground">
        {t("beat.opening.sofar", { count: board.qualified })}{" "}
        {need > 0 ? t("beat.opening.need", { count: need }) : t("beat.opening.in")}
      </p>
    </div>
  );
}

function Rows({
  rows,
  kind,
  userId,
}: {
  rows: BoardRow[];
  kind: "members" | "ai";
  userId: string;
}) {
  const { t } = useTranslation("market");
  const grid =
    "grid grid-cols-[1.75rem_minmax(0,1fr)_3.25rem_4.25rem] items-center gap-2 px-3 sm:grid-cols-[2.25rem_minmax(0,1fr)_4rem_6rem_5.5rem] sm:px-4";
  return (
    <div role="table" className="space-y-2">
      <div role="row" className={cn(grid, "text-[13px] text-muted-foreground")}>
        <span role="columnheader" aria-label="#" />
        <span role="columnheader">
          {t(kind === "members" ? "beat.board.member" : "beat.board.tipster")}
        </span>
        <span role="columnheader" className="text-right">
          {t("beat.board.calls")}
        </span>
        <span role="columnheader" className="hidden text-right sm:block">
          {t("beat.board.aheadHead")}
        </span>
        <span role="columnheader" className="text-right">
          {t("beat.board.average")}
        </span>
      </div>
      {rows.map((r) => {
        const me = r.user_id === userId;
        return (
          <div
            role="row"
            key={r.user_id}
            className={cn(
              grid,
              "min-h-14 rounded-2xl py-2 text-[15px] tnum",
              me ? "bg-mint text-mint-ink" : "bg-muted/60",
            )}
          >
            <span role="cell" className="font-display font-extrabold">
              {r.rank}
            </span>
            <span role="cell" className="flex min-w-0 items-center gap-2.5">
              <Monogram name={r.username} />
              {me ? (
                <span className="font-semibold">{t("beat.board.you")}</span>
              ) : (
                <ProfileLink username={r.username} className="min-w-0 truncate" />
              )}
            </span>
            <span role="cell" className="text-right">
              {r.calls}
            </span>
            <span role="cell" className="hidden text-right sm:block">
              {t("beat.board.aheadOf", { ahead: r.ahead, total: r.calls })}
            </span>
            <span role="cell" className="text-right font-display text-[17px] font-extrabold">
              {signedAverage(r.average)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
