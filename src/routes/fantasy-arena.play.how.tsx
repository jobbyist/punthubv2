import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { bigButton, panel } from "@/components/fantasy-arena/arena-parts";
import { useArenaSport } from "@/components/fantasy-arena/arena-sport";
import { SportHow } from "@/components/fantasy-arena/sport-how";
import { usePilotAccess } from "@/lib/arena-story/data";
import {
  ARENA_POSITIONS,
  CAPTAIN_MULTIPLIER,
  MAX_PER_CLUB,
  SCORING,
  SQUAD_BUDGET,
} from "@/lib/fantasy-rules";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/how")({ component: HowIndex });

const h2 = "font-display text-xl font-extrabold tracking-tight";
export const HOW_STEPS = [
  "squad",
  "captain",
  "lock",
  "watch",
  "table",
  "league",
  "sprint",
  "cup",
] as const;

function HowIndex() {
  const sport = useArenaSport();
  return sport === "soccer" ? <HowPage /> : <SportHow sport={sport} />;
}

function HowPage() {
  const { t } = useTranslation("fantasy-arena");
  const pilot = usePilotAccess();
  const plus = (n: number) => (n > 0 ? `+${n}` : String(n));
  const flat = [
    ["start", plus(SCORING.start)],
    ["sixty", plus(SCORING.sixty)],
    ["assist", plus(SCORING.assist)],
    ["saves", plus(SCORING.saves)],
    ["yellow", plus(SCORING.yellow)],
    ["red", plus(SCORING.red)],
    ["own_goal", plus(SCORING.own_goal)],
  ] as const;
  return (
    <div className="space-y-5">
      <h1 className="font-display text-[28px] font-black tracking-[-0.03em]">{t("how.title")}</h1>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <ol className="space-y-5 rounded-[28px] bg-primary p-6 text-primary-foreground">
          {HOW_STEPS.map((step, i) => (
            <li key={step} className="grid grid-cols-[36px_1fr] gap-2.5">
              <span className="font-display text-3xl font-black leading-none">{i + 1}</span>
              <span>
                <span className="block font-display text-lg font-extrabold">
                  {t(`how.steps.${step}.title`)}
                </span>
                <span className="mt-1 block text-[15px] leading-snug">
                  {t(`how.steps.${step}.body`, { budget: SQUAD_BUDGET, club: MAX_PER_CLUB })}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <section className={cn(panel, "space-y-4")} aria-labelledby="how-points">
          <h2 id="how-points" className={h2}>
            {t("how.points")}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-[15px]">
              <thead>
                <tr className="text-right text-xs text-muted-foreground">
                  <th scope="col" className="py-2 text-left">
                    {t("builder.positions")}
                  </th>
                  {(["goal", "clean_sheet"] as const).map((k) => (
                    <th key={k} scope="col" className="py-2 pl-3">
                      {t(`how.score.${k}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ARENA_POSITIONS.map((p) => (
                  <tr key={p} className="border-t border-border">
                    <th scope="row" className="py-2.5 text-left font-semibold">
                      {t(`position.${p}`)}
                    </th>
                    {(["goal", "clean_sheet"] as const).map((k) => (
                      <td key={k} className="py-2.5 pl-3 text-right font-display font-black tnum">
                        {SCORING[k][p] ? plus(SCORING[k][p]) : "0"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="pb-2 text-xs text-muted-foreground">{t("how.score.cleanNote")}</p>
          </div>
          <dl className="divide-y divide-border text-[15px]">
            {flat.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <dt>{t(`how.score.${k}`)}</dt>
                <dd className="font-display font-black tnum">{v}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 py-2.5">
              <dt>{t("how.score.captain")}</dt>
              <dd className="font-display font-black tnum">x{CAPTAIN_MULTIPLIER}</dd>
            </div>
          </dl>
        </section>
      </div>
      <section className={cn(panel, "space-y-2")}>
        <h2 className={h2}>{t("how.fairTitle")}</h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">{t("how.fair")}</p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          {t(pilot.story ? "how.arenaPointsStory" : "how.arenaPoints")}
        </p>
      </section>
      <Link to="/fantasy-arena/play/squad" className={bigButton}>
        {t("home.build")}
      </Link>
    </div>
  );
}
