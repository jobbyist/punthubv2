import { useEffect, useState } from "react";
import { motion, animate, useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";
import { communitySplit } from "@/lib/psl/community-split";

function CountUp({ value }: { value: number }) {
  const [count, setCount] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) {
      setCount(value);
      return;
    }
    const controls = animate(0, value, {
      duration: 0.85,
      ease: "easeOut",
      onUpdate: (v) => setCount(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, reduce]);
  return <>{count}%</>;
}

/** Community Match result split: recorded picks from members and from Puntr's AI tipsters, counted and named. */
export function CrowdSplit({
  picks,
  teams,
}: {
  picks: { market: string; selection: string; is_ai_participant?: boolean }[];
  teams: { home: string; away: string };
}) {
  const { t } = useTranslation("match");
  const split = communitySplit(picks, 1);
  if (!split) return null;
  const rows = [
    { key: "home", label: teams.home, pct: split.home, color: "bg-primary" },
    { key: "draw", label: t("crowd.draw"), pct: split.draw, color: "bg-sun" },
    { key: "away", label: teams.away, pct: split.away, color: "bg-foreground" },
  ] as const;
  return (
    <section className="rounded-2xl bg-card p-5" aria-labelledby="crowd-title">
      <h2 id="crowd-title" className="text-lg">
        {t("crowd.title")}
      </h2>
      <div
        className="mt-4 flex h-4 overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={rows.map((r) => `${r.label} ${r.pct}%`).join(", ")}
      >
        {rows.map((r) => (
          <motion.div
            key={r.key}
            initial={{ width: 0 }}
            animate={{ width: `${r.pct}%` }}
            transition={{ duration: 0.85, ease: "easeOut" }}
            className={r.color}
          />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {rows.map((r) => (
          <div key={r.key} className="min-w-0">
            <div className="mb-1 flex items-center gap-1.5">
              <span className={`size-2 shrink-0 rounded-full ${r.color}`} />
              <span className="truncate text-xs text-muted-foreground">{r.label}</span>
            </div>
            <p className="text-xl font-bold tabular-nums">
              <CountUp value={r.pct} />
            </p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[13px] leading-snug text-muted-foreground">
        {t("crowd.from", {
          members: t("crowd.members", { count: split.members }),
          ai: t("crowd.ai", { count: split.ai }),
        })}
        {split.total < 5 ? ` ${t("crowd.early")}` : ""}
      </p>
    </section>
  );
}
