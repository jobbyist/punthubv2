import { useTranslation } from "react-i18next";

import { record, signedAverage, signedPoints } from "@/lib/market/beat";
import { MoveTrack } from "@/components/market/parts";
import { cn } from "@/lib/utils";

const HALF = 72;

/** Your last ten calls: a bar up for each one that was ahead of the market, down for each one behind. */
export function RecordPanel({ calls }: { calls: readonly { points: number }[] }) {
  const { t } = useTranslation("market");
  const r = record(calls);
  const above = Math.max(1, ...r.points);
  const below = Math.max(0, ...r.points.map((p) => -p));
  const unit = Math.min(26, (HALF * 2) / (above + below));
  return (
    <div className="space-y-4 rounded-[1.375rem] bg-pitch-raised p-5 text-white sm:p-6">
      <p className="text-[15px] font-semibold">
        {t("beat.record.title", { count: r.points.length })}
      </p>
      <div
        className="flex gap-2"
        role="img"
        aria-label={t("beat.record.chart", { ahead: r.ahead, total: r.points.length })}
      >
        {r.points.map((p, i) => (
          <div
            key={i}
            className="flex max-w-14 flex-1 flex-col text-center text-[13px] font-semibold tnum"
          >
            <div
              className="flex flex-col justify-end gap-1.5"
              style={{ height: above * unit + 26 }}
            >
              {p >= 0 && <span>{signedPoints(p)}</span>}
              {p >= 0 && (
                <span
                  className={cn("puntr-rise rounded-md", p > 0 ? "bg-volt" : "bg-pitch-muted")}
                  style={{ height: Math.max(3, p * unit), animationDelay: `${i * 40}ms` }}
                />
              )}
            </div>
            <span className="my-1 h-0.5 rounded-full bg-pitch-line" />
            <div
              className="flex flex-col gap-1.5"
              style={{ height: below ? below * unit + 26 : 0 }}
            >
              {p < 0 && (
                <span
                  className="puntr-rise rounded-md bg-[#6f7b72]"
                  style={{ height: -p * unit, animationDelay: `${i * 40}ms` }}
                />
              )}
              {p < 0 && <span>{signedPoints(p)}</span>}
            </div>
          </div>
        ))}
      </div>
      <dl className="flex gap-4">
        <Stat
          value={t("beat.record.of", { ahead: r.ahead, total: r.points.length })}
          label={t("beat.record.ahead")}
        />
        <Stat value={signedAverage(r.average)} label={t("beat.record.average")} />
      </dl>
    </div>
  );
}

const Stat = ({ value, label }: { value: string; label: string }) => (
  <div className="flex flex-1 flex-col-reverse justify-end gap-1">
    <dt className="text-sm leading-snug text-pitch-muted">{label}</dt>
    <dd className="font-display text-[26px] font-extrabold leading-none tnum">{value}</dd>
  </div>
);

/** Before a first call: what being ahead means, with made-up teams and the word "example" on it. */
export function ExamplePanel() {
  const { t } = useTranslation("market");
  return (
    <div className="space-y-4 rounded-[1.375rem] bg-pitch-raised p-5 text-white sm:p-6">
      <p className="text-sm text-pitch-muted">{t("beat.example.label")}</p>
      <MoveTrack was={42} now={45} />
      <ol className="space-y-2 text-[15px]">
        <li>{t("beat.example.lock")}</li>
        <li>{t("beat.example.close")}</li>
        <li className="font-display text-lg font-extrabold text-volt">
          {t("beat.example.result")}
        </li>
      </ol>
    </div>
  );
}
