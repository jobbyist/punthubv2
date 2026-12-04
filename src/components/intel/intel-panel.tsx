import { BarChart3, Brain, Gauge, Target } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { MatchModel } from "@/lib/match/model";

/**
 * Intelligence for a fixture: Confidence Score, Algorithmic Read, odds comparison and model analysis.
 * Figures come only from `matchModel` (recorded results). Odds comparison is in development from 11 December and
 * not available yet (no bookmaker names). With no `model` the panel is the signed-out preview.
 */
export function IntelPanel({
  compact = false,
  model,
  teams,
}: {
  compact?: boolean;
  /** `null`: not enough results. Omitted: preview with no figures. */
  model?: MatchModel | null | undefined;
  teams?: { home: string; away: string };
}) {
  const { t } = useTranslation("intel");
  const missing = model === null ? t("notEnough") : t("preview");
  const read =
    model && teams
      ? model.read === "home" || model.read === "away"
        ? t("leans", { team: teams[model.read] })
        : t(model.read === "draw" ? "leansDraw" : "even")
      : missing;
  const num = (n: number) => n.toFixed(1);
  return (
    <div className={`grid gap-2 ${compact ? "" : "sm:grid-cols-2"} text-xs`}>
      <div className="flex items-center gap-3 border border-border p-2">
        <Gauge className="size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-2 font-semibold">
            {t("confidence")}
            {model && <span className="tnum">{t("outOf", { score: model.confidence })}</span>}
          </p>
          <div className="mt-1 h-1.5 w-full bg-muted" role="presentation">
            <div className="h-full bg-primary" style={{ width: `${model?.confidence ?? 0}%` }} />
          </div>
          <p className="mt-1 text-muted-foreground">{model ? t("confidenceMeans") : missing}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 border border-border p-2">
        <Target className="size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <p className="font-semibold">{t("algoRead")}</p>
          <p
            className={
              model ? "mt-0.5 font-display text-sm font-extrabold" : "mt-0.5 text-muted-foreground"
            }
          >
            {read}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3 border border-border p-2">
        <BarChart3 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0">
          <p className="font-semibold">{t("odds")}</p>
          <p className="mt-0.5 text-muted-foreground">{t("oddsSoon")}</p>
        </div>
      </div>
      <div className="flex items-start gap-3 border border-border p-2">
        <Brain className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 space-y-1 text-muted-foreground">
          <p className="font-semibold text-foreground">{t("analysis")}</p>
          {model && teams ? (
            <>
              {(["home", "away"] as const).map((s) => (
                <p key={s}>
                  {t("sideLine", {
                    team: teams[s],
                    played: model[s].played,
                    scored: num(model[s].scored),
                    conceded: num(model[s].conceded),
                  })}
                </p>
              ))}
              {model.stale && <p>{t("stale")}</p>}
              <p className="text-[11px]">{t("method")}</p>
            </>
          ) : (
            <p>{missing}</p>
          )}
        </div>
      </div>
    </div>
  );
}
