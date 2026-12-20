import { Brain, Gauge, Target } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PolymarketOddsPanel, type PolymarketComparison } from "@/components/intel/polymarket-odds";
import type { MatchModel } from "@/lib/match/model";

/**
 * Intelligence for a fixture: Confidence Score, Algorithmic Read, market comparison and model analysis.
 * Match figures come only from matchModel (recorded results). Polymarket prices are a separate, source-attributed
 * market signal and are withheld unless the provider supplies a fresh, sufficiently liquid comparison.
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
      ¶»§q«^