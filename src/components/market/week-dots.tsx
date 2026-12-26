import { useTranslation } from "react-i18next";

import { SIDES_OF_THE_WEEK, wasRight, type Week } from "@/lib/market/week";
import { cn } from "@/lib/utils";

/** The week at a glance: one dot per match for each of the three, filled when that call was right. */
export function WeekDots({ week }: { week: Week }) {
  const { t } = useTranslation("market");
  return (
    <div className="space-y-6 rounded-[1.375rem] bg-pitch-raised p-5 text-white sm:p-6">
      {SIDES_OF_THE_WEEK.map((who) => (
        <div key={who} className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-semibold">{t(`week.caller.${who}`)}</span>
            <span className="font-display text-[30px] font-extrabold leading-none tnum">
              {week[who]}
            </span>
          </div>
          <div
            className="flex flex-wrap gap-1.5"
            role="img"
            aria-label={t("week.dots", {
              who: t(`week.caller.${who}`),
              right: week[who],
              total: week.matches,
            })}
          >
            {week.rows.map((m, i) => (
              <span
                key={m.id}
                className={cn(
                  "puntr-pop size-[17px] rounded-full",
                  wasRight(m, who) ? "bg-volt" : "border-2 border-[#56625a]",
                )}
                style={{ animationDelay: `${i * 18}ms` }}
              />
            ))}
          </div>
        </div>
      ))}
      <p className="text-sm text-pitch-muted">{t("week.legend")}</p>
    </div>
  );
}
