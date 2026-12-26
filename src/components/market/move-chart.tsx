import { useTranslation } from "react-i18next";

import { useOutcome } from "@/components/market/parts";
import { formatShortDay } from "@/lib/format";
import { SIDES, type Move } from "@/lib/market/moves";

const W = 100;
const H = 100;

/**
 * The biggest move on screen, drawn from the prices Puntr stored. A price holds until it changes, so the line is stepped,
 * not smoothed. Labels are HTML, so they stay readable at every width.
 */
export function MoveChart({ move, now }: { move: Move; now: number }) {
  const { t } = useTranslation("market");
  const outcome = useOutcome();
  const { match, side } = move;
  const col = SIDES.indexOf(side) + 1;
  const points = match.series.map((p) => [p[0] * 1000, p[col] as number] as const);
  const first = points[0]!;
  const last = points.at(-1)!;
  const start = first[0];
  const end = Math.max(now, last[0], start + 1);
  const values = points.map(([, v]) => v);
  const low = Math.floor(Math.min(...values)) - 1;
  const high = Math.ceil(Math.max(...values)) + 1;
  const x = (at: number) => ((at - start) / (end - start)) * W;
  const y = (v: number) => H - ((v - low) / (high - low)) * H;
  const line =
    points.map(([at, v], i) => (i ? `H${x(at)}V${y(v)}` : `M0 ${y(v)}`)).join("") + `H${W}`;
  const ticks = [high - 1, Math.round((high + low) / 2), low + 1].filter(
    (v, i, all) => all.indexOf(v) === i,
  );
  const what = outcome(match, side);
  return (
    <figure className="space-y-3 rounded-[1.375rem] bg-pitch-raised p-5 text-white">
      <figcaption className="space-y-1.5">
        <span className="flex items-center justify-between gap-3 text-sm text-pitch-muted">
          <span>{t("moves.hero.biggest")}</span>
          <span>{formatShortDay(match.kickoff_at)}</span>
        </span>
        <span className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <span className="font-display text-xl font-extrabold leading-tight">{what}</span>
          <span className="font-display text-2xl font-extrabold leading-tight text-volt tnum">
            {t("fromTo", { was: move.was, now: move.now })}
          </span>
        </span>
      </figcaption>
      <div className="flex gap-2.5">
        <div className="relative w-9 shrink-0 text-[13px] text-pitch-muted tnum" aria-hidden="true">
          {ticks.map((v) => (
            <span key={v} className="absolute -translate-y-1/2" style={{ top: `${y(v)}%` }}>
              {v}%
            </span>
          ))}
        </div>
        <div className="relative h-40 flex-1 sm:h-52">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            role="img"
            aria-label={t("moves.hero.chart", { what, was: move.was, now: move.now })}
          >
            {ticks.map((v) => (
              <path
                key={v}
                d={`M0 ${y(v)}H${W}`}
                stroke="var(--pitch-line)"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path d={`${line}V${H}H0Z`} fill="var(--volt)" fillOpacity="0.12" />
            <path
              d={line}
              fill="none"
              stroke="var(--volt)"
              strokeWidth="3.5"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span
            className="absolute left-0 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-volt bg-pitch"
            style={{ top: `${y(first[1])}%` }}
            aria-hidden="true"
          />
          <span
            className="absolute right-0 size-4 -translate-y-1/2 translate-x-1/2 rounded-full bg-volt"
            style={{ top: `${y(last[1])}%` }}
            aria-hidden="true"
          />
        </div>
      </div>
      <div
        className="flex justify-between gap-3 pl-11 text-[13px] text-pitch-muted"
        aria-hidden="true"
      >
        <span>
          {t("moves.hero.opened")}, {formatShortDay(start)}
        </span>
        <span>{t("moves.hero.now")}</span>
      </div>
    </figure>
  );
}
