import { useTranslation } from "react-i18next";

import { formatShortDay, formatTime } from "@/lib/format";
import type { PickDraft } from "@/lib/quick-picks";

/** The picks a visitor made before signing up, shown above the sign-up form so they know nothing was lost. */
export function PendingTicket({ picks, className }: { picks: PickDraft[]; className?: string }) {
  const { t } = useTranslation("match");
  if (picks.length === 0) return null;
  return (
    <section
      aria-label={t("quick.ticket.title", { count: picks.length })}
      className={`rounded-2xl bg-[#0c100d] p-5 text-white ${className ?? ""}`}
    >
      <p className="text-sm text-white/75">{t("quick.ticket.title", { count: picks.length })}</p>
      <ul className="mt-1 divide-y divide-dashed divide-white/25">
        {picks.map((d) => (
          <li key={d.fixtureId} className="py-3 first:pt-1 last:pb-0">
            <p className="font-display text-2xl font-extrabold leading-tight tracking-tight">
              {d.selection === "draw"
                ? t("selection.draw")
                : t("share.toWin", { team: d[d.selection] })}
            </p>
            <p className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-sm text-white/80">
              <span>
                {d.home} v {d.away}
              </span>
              <span className="tnum">
                {formatShortDay(d.kickoffAt)}, {formatTime(d.kickoffAt)}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
