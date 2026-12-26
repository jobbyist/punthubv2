import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { useAsync } from "@/hooks/use-async";
import { fetchMyCalls, useMarketAccess } from "@/lib/market/api";
import { callResult, signedPoints } from "@/lib/market/beat";
import { selectionLabel } from "@/lib/pick-labels";
import { cn } from "@/lib/utils";

/** After kick-off, on the match page: whether each of your picks was ahead of the market. */
export function MyMarketCalls({
  fixture,
}: {
  fixture: { id: string; home: string; away: string };
}) {
  const { t } = useTranslation("market");
  const { t: tm } = useTranslation("match");
  const { user } = useSession();
  const on = useMarketAccess()?.open.includes("beat_market") ?? false;
  const { data } = useAsync(
    () => (on && user ? fetchMyCalls(fixture.id) : Promise.resolve(null)),
    [fixture.id, on, user?.id],
  );
  if (!data?.latest.length) return null;
  return (
    <ul className="space-y-2">
      {data.latest.map((c) => {
        const result = callResult(c.points);
        return (
          <li key={c.prediction_id}>
            <Link
              to="/beat-the-market"
              search={{ tab: "mine" }}
              className={cn(
                "flex min-h-16 items-center justify-between gap-4 rounded-[1.375rem] px-5 py-3",
                result === "ahead" ? "bg-mint text-mint-ink" : "bg-card",
              )}
            >
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold">{t(`beat.pick.${result}`)}</span>
                <span className="block text-[13px] opacity-80">
                  {selectionLabel(tm, { ...c, line: null }, fixture)}.{" "}
                  {t("beat.mine.line", { was: Math.round(c.was), now: Math.round(c.now) })}
                </span>
              </span>
              <span className="shrink-0 font-display text-xl font-extrabold tnum">
                {signedPoints(c.points)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
