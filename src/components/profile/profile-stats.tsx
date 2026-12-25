import { Gauge, Layers, ListChecks, Percent, TrendingUp, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useCountUp } from "@/hooks/use-count-up";
import { formatUnits, pct } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface ProfileStatsData {
  picks: number;
  settled: number;
  win_rate: number | null;
  units: number;
  roi: number | null;
  form_last_10: string | null;
}

const CHIP: Record<string, string> = {
  W: "bg-primary-soft text-primary",
  L: "bg-destructive/10 text-destructive",
  V: "bg-muted text-muted-foreground",
};

function Tile({
  icon: Icon,
  label,
  index,
  tone,
  children,
}: {
  icon: LucideIcon;
  label: string;
  index: number;
  tone?: "positive";
  children: React.ReactNode;
}) {
  return (
    <div
      className="puntr-rise rounded-xl border border-border bg-card p-4"
      style={{ ["--i" as string]: index }}
    >
      <span className="grid size-8 place-items-center rounded-lg bg-primary-soft text-primary">
        <Icon className="size-4" aria-hidden />
      </span>
      <p
        className={cn(
          "mt-3 font-display text-2xl font-extrabold tnum",
          tone === "positive" && "text-primary",
        )}
      >
        {children}
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function Count({ value }: { value: number }) {
  return <>{useCountUp(value).toLocaleString("en-ZA")}</>;
}

/** Stat tiles with count-up numbers, then the last-10 form strip. Everything is the member's verified record. */
export function ProfileStats({ stats }: { stats: ProfileStatsData }) {
  const { t } = useTranslation("account");
  const form = stats.form_last_10 ? stats.form_last_10.split("") : [];
  const won = form.filter((c) => c === "W").length;
  const lost = form.filter((c) => c === "L").length;
  const voided = form.filter((c) => c === "V").length;
  const dash = t("record.stats.noRoi");

  return (
    <section id="profile-record" className="scroll-mt-32">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile icon={Layers} label={t("record.stats.picks")} index={0}>
          <Count value={stats.picks} />
        </Tile>
        <Tile icon={ListChecks} label={t("record.stats.settled")} index={1}>
          <Count value={stats.settled} />
        </Tile>
        <Tile icon={Percent} label={t("record.stats.winRate")} index={2}>
          {stats.win_rate === null ? dash : pct(stats.win_rate, 0)}
        </Tile>
        <Tile
          icon={TrendingUp}
          label={t("record.stats.units")}
          index={3}
          {...(formatUnits(stats.units).startsWith("+") ? { tone: "positive" as const } : {})}
        >
          {formatUnits(stats.units)}
        </Tile>
        <Tile icon={Gauge} label={t("record.stats.roi")} index={4}>
          {stats.roi === null ? dash : pct(stats.roi, 1)}
        </Tile>
      </div>

      <div
        className="puntr-rise mt-3 rounded-xl border border-border bg-card p-4"
        style={{ ["--i" as string]: 5 }}
      >
        <p className="text-xs font-semibold text-muted-foreground">{t("record.stats.form")}</p>
        {form.length > 0 ? (
          <>
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t("record.stats.form")}>
              {form.map((c, i) => (
                <li
                  key={i}
                  className={cn(
                    "puntr-pop grid size-9 place-items-center rounded-lg text-sm font-bold",
                    CHIP[c] ?? CHIP["V"],
                  )}
                  style={{ ["--i" as string]: i * 0.4 }}
                >
                  {c}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              {t("record.profile.formSummary", { won, lost, voided })} · {t("record.legend")}
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">{t("record.stats.formNone")}</p>
        )}
        <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
          {t("record.stats.sampleNote", { count: stats.settled })}
        </p>
      </div>
    </section>
  );
}
