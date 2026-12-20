import { Brain, Gauge, Target } from "lucide-react";
import { useTranslation } from "react-i18next";

import {
  PolymarketOddsPanel,
  type PolymarketComparison,
} from "@/components/intel/polymarket-odds";
import type { MatchModel } from "@/lib/match/model";

/**
 * Intelligence for a fixture: confidence, algorithmic read, market comparison and model analysis.
 * Match figures come only from matchModel (recorded results). Polymarket prices are a separate,
 * source-attributed market signal and are withheld unless the provider supplies a fresh, liquid market.
 */
export function IntelPanel({
  compact = false,
  model,
  teams,
  competition,
  polymarketComparison,
}: {
  compact?: boolean;
  /** null: not enough results. Omitted: preview with no figures. */
  model?: MatchModel | null | undefined;
  teams?: { home: string; away: string };
  competition?: string;
  polymarketComparison?: PolymarketComparison | null;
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
    <div className={["grid gap-2", compact ? "" : "sm:grid-cols-2", "text-xs"].join(" ")}>
      <div className="flex items-center gap-3 border border-border p-2">
        <Gauge className="size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-2 font-semibold">
            {t("confidence")}
            {model && <span className="tnum">{t("outOf", { score: model.confidence })}</span>}
          </p>
          <div className="mt-1 h-1.5 w-full bg-muted" role="presentation">
            <div
              className="h-full bg-primary"
              style={{ width: String(model?.confidence ?? 0) + "%" }}
            />
          </div>
          <p className="mt-1 text-muted-foreground">
            {model ? t("confidenceMeans") : missing}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 border border-border p-2">
        <Target className="size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <p className="font-semibold">{t("algoRead")}</p>
          <p
            className={
              model
                ? "mt-0.5 font-display text-sm font-extrabold"
                : "mt-0.5 text-muted-foreground"
            }
          >
            {read}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 border border-border p-2">
        <Brain className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 space-y-1 text-muted-foreground">
          <p className="font-semibold text-foreground">{t("analysis")}</p>
          {model && teams ? (
            <>
              {(["home", "away"] as const).map((side) => (
                <p key={side}>
                  {t("sideLine", {
                    team: teams[side],
                    played: model[side].played,
                    scored: num(model[side].scored),
                    conceded: num(model[side].conceded),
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

      {teams && competition && (
        <div className="col-span-full">
          <PolymarketOddsPanel
            homeTeam={teams.home}
            awayTeam={teams.away}
            competition={competition}
            {...(polymarketComparison !== undefined
              ? { comparison: polymarketComparison }
              : {})}
          />
        </div>
      )}
    </div>
  );
}
