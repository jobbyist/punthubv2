import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { RankRow } from "@/components/leader-board";
import { useSession } from "@/components/session";
import { useAsync } from "@/hooks/use-async";
import { fetchPslWeeklyBoard } from "@/lib/competitions/hub-data";
import { cn } from "@/lib/utils";

/**
 * This week's Betway Premiership points board: every member's PSL picks, Monday to Sunday (SAST), scored with the
 * same competition points as Leaderboards > Points. Public, so visitors can see who is leading the PSL this week.
 */
export function PslWeeklyBoard({ limit = 10, className }: { limit?: number; className?: string }) {
  const { t } = useTranslation("competitions");
  const { profile } = useSession();
  const board = useAsync(() => fetchPslWeeklyBoard(limit), [limit]);
  const rows = board.data ?? [];
  const top = Math.max(0, ...rows.map((r) => r.points));

  return (
    <section aria-labelledby="psl-weekly-title" className={cn("card-surface p-4", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="psl-weekly-title" className="text-lg">
          {t("weekly.title")}
        </h2>
        <Link to="/leaderboards" className="text-xs font-semibold text-primary hover:underline">
          {t("weekly.all")}
        </Link>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{t("weekly.lead")}</p>
      {board.loading && !board.data ? (
        <p className="mt-4 text-sm text-muted-foreground">{t("loading")}</p>
      ) : rows.length === 0 ? (
        <p className="mt-4 border border-dashed border-border p-3 text-sm text-muted-foreground">
          {board.failed ? t("weekly.failed") : t("weekly.empty")}
        </p>
      ) : (
        <ol className="mt-3 divide-y divide-border border border-border">
          {rows.map((row, i) => (
            <RankRow
              key={row.username}
              rank={row.rank}
              index={i}
              name={row.username}
              nameSlot={<>@{row.username}</>}
              highlight={profile?.username === row.username}
              isAi={row.isAi}
              primary={row.points}
              {...(top > 0 ? { share: row.points / top } : {})}
              stats={[
                { label: t("weekly.accuracy"), value: `${row.accuracy.toFixed(1)}%` },
                { label: t("weekly.correct"), value: row.correct },
                { label: t("weekly.settled"), value: row.settled },
              ]}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
