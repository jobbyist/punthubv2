import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { bigButton, panel } from "@/components/fantasy-arena/arena-parts";
import { sportSearch } from "@/components/fantasy-arena/arena-sport";
import { ArenaPointsNote, HowCards } from "@/components/fantasy-arena/cards/how-cards";
import {
  BASKETBALL_SCORING,
  CAPTAIN_MULTIPLIER,
  MAX_PER_CLUB,
  RUGBY_SCORING,
  SQUAD_BUDGET,
  type ArenaSport,
} from "@/lib/fantasy-rules";
import { cn } from "@/lib/utils";

const h2 = "font-display text-xl font-extrabold tracking-tight";
export const SPORT_STEPS = ["squad", "captain", "lock", "watch", "table", "sprint"] as const;
const SCORES = { rugby: RUGBY_SCORING, basketball: BASKETBALL_SCORING };

/** How to play rugby or basketball in the Arena. The points come straight from the rules the engine uses. */
export function SportHow({ sport }: { sport: Exclude<ArenaSport, "soccer"> }) {
  const { t } = useTranslation("fantasy-arena");
  return (
    <div className="space-y-5">
      <h1 className="font-display text-[28px] font-black tracking-[-0.03em]">{t("how.title")}</h1>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <ol className="space-y-5 rounded-[28px] bg-primary p-6 text-primary-foreground">
          {SPORT_STEPS.map((step, i) => (
            <li key={step} className="grid grid-cols-[36px_1fr] gap-2.5">
              <span className="font-display text-3xl font-black leading-none">{i + 1}</span>
              <span>
                <span className="block font-display text-lg font-extrabold">
                  {t(`how.steps.${step}.title`)}
                </span>
                <span className="mt-1 block text-[15px] leading-snug">
                  {t(`sports.how.${sport}.${step}`, { budget: SQUAD_BUDGET, club: MAX_PER_CLUB })}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <section className={cn(panel, "space-y-3")} aria-labelledby="how-points">
          <h2 id="how-points" className={h2}>
            {t("how.points")}
          </h2>
          <dl className="divide-y divide-border text-[15px]">
            {Object.entries(SCORES[sport]).map(([k, points]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <dt>{t(`sports.score.${sport}.${k}`)}</dt>
                <dd
                  className={cn(
                    "font-display font-black tnum",
                    points > 0 ? "text-primary" : "text-[var(--arena-gold)]",
                  )}
                >
                  {points > 0 ? `+${points}` : points}
                </dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 py-2.5">
              <dt>{t("how.score.captain")}</dt>
              <dd className="font-display font-black tnum">x{CAPTAIN_MULTIPLIER}</dd>
            </div>
          </dl>
          <p className="text-sm text-muted-foreground">{t(`sports.length.${sport}`)}</p>
        </section>
      </div>
      <section className={cn(panel, "space-y-2")}>
        <h2 className={h2}>{t("how.fairTitle")}</h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">{t("how.fair")}</p>
        <ArenaPointsNote />
      </section>
      <HowCards sport={sport} />
      <Link to="/fantasy-arena/play/squad" search={sportSearch(sport)} className={bigButton}>
        {t("home.build")}
      </Link>
    </div>
  );
}
