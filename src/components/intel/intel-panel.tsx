import { Brain, Target } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PolymarketOddsPanel, type PolymarketComparison } from "@/components/intel/polymarket-odds";
import type { MatchModelV2 } from "@/lib/match/model-v2";

export function IntelPanel({
  compact = false,
  model,
  teams,
  competition,
  polymarketComparison,
}: {
  compact?: boolean;
  model?: MatchModelV2 | null | undefined;
  teams?: { home: string; away: string };
  competition?: string;
  polymarketComparison?: PolymarketComparison | null | undefined;
}) {
  const { t } = useTranslation("intel");
  const missing = model === null ? t("notEnough") : t("loading");
  const read =
    model && teams
      ? model.read === "home"
        ? t("leans", { team: teams.home })
        : model.read === "away"
          ? t("leans", { team: teams.away })
          : model.read === "draw"
            ? t("leansDraw")
            : t("even")
      : missing;
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  const xg = model?.features.xg;
  const performance = model?.features.performance;
  const news = model?.features.teamNews ?? [];
  const injuries = model?.features.injuries ?? [];
  const lineups = model?.features.lineups ?? [];
  const tactics = model?.features.tactics;
  const puntPicks = model?.features.puntPicks;

  return (
    <div className={["grid gap-2", compact ? "" : "sm:grid-cols-2", "text-xs"].join(" ")}>
      <div className="flex items-center gap-3 border border-border p-3">
        {model ? (
          <ConfidenceDial value={model.confidence} label={t("confidence")} />
        ) : (
          <div
            className="grid size-16 shrink-0 place-items-center rounded-full border-4 border-muted text-muted-foreground"
            role="img"
            aria-label={t("confidence")}
          >
            <span className="font-display text-lg font-bold" aria-hidden="true">
              –
            </span>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("confidence")}</p>
          <p className="mt-1 leading-relaxed text-muted-foreground">
            {model ? t("confidenceEvidence", { coverage: model.coverage.total }) : missing}
          </p>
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

      <div className="col-span-full border border-border p-3">
        <div className="flex items-center gap-2">
          <Brain className="size-4 shrink-0 text-primary" aria-hidden />
          <p className="font-semibold text-foreground">{t("analysis")}</p>
          {model && (
            <span className="ml-auto text-[10px] text-muted-foreground">{model.version}</span>
          )}
        </div>
        {model && teams ? (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-muted/50 p-2">
                <p className="text-[10px] text-muted-foreground">{t("expectedGoals")}</p>
                <p className="mt-1 font-display text-base font-extrabold tabular-nums">
                  {teams.home} {model.expectedGoals.home.toFixed(2)}
                </p>
                <p className="font-display text-base font-extrabold tabular-nums">
                  {teams.away} {model.expectedGoals.away.toFixed(2)}
                </p>
              </div>
              <div className="rounded-2xl bg-muted/50 p-2">
                <p className="text-[10px] text-muted-foreground">{t("outcomeProbabilities")}</p>
                <p className="mt-1 tabular-nums">
                  {teams.home}: <b>{percent(model.probabilities.home)}</b>
                </p>
                <p className="tabular-nums">
                  {t("draw")}: <b>{percent(model.probabilities.draw)}</b>
                </p>
                <p className="tabular-nums">
                  {teams.away}: <b>{percent(model.probabilities.away)}</b>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-muted-foreground">
              <p>
                {teams.home}: {t("formLabel")}{" "}
                <b className="text-foreground">{model.home.form || "—"}</b> · {model.home.played}{" "}
                {t("matches")}
              </p>
              <p>
                {teams.away}: {t("formLabel")}{" "}
                <b className="text-foreground">{model.away.form || "—"}</b> · {model.away.played}{" "}
                {t("matches")}
              </p>
              <p>
                {teams.home}: {t("strengthIndex")}{" "}
                <b className="text-foreground">{model.home.strengthIndex?.toFixed(2) ?? "—"}</b>
              </p>
              <p>
                {teams.away}: {t("strengthIndex")}{" "}
                <b className="text-foreground">{model.away.strengthIndex?.toFixed(2) ?? "—"}</b>
              </p>
            </div>

            {model.features.headToHead.played > 0 && (
              <p className="text-muted-foreground">
                {t("h2hSummary", {
                  played: model.features.headToHead.played,
                  homeTeam: teams.home,
                  homeWins: model.features.headToHead.homeWins,
                  draws: model.features.headToHead.draws,
                  awayTeam: teams.away,
                  awayWins: model.features.headToHead.awayWins,
                })}
              </p>
            )}

            {xg && (
              <p className="text-muted-foreground">
                {t("xgSummary", {
                  homeTeam: teams.home,
                  home: xg.homeFor?.toFixed(2) ?? "—",
                  homeAgainst: xg.homeAgainst?.toFixed(2) ?? "—",
                  awayTeam: teams.away,
                  away: xg.awayFor?.toFixed(2) ?? "—",
                  awayAgainst: xg.awayAgainst?.toFixed(2) ?? "—",
                  homeSample: xg.homeSample ?? "—",
                  awaySample: xg.awaySample ?? "—",
                })}
              </p>
            )}

            {performance && (
              <div>
                <p className="font-semibold">{t("performanceMetrics")}</p>
                <div className="mt-1 grid grid-cols-2 gap-2 text-muted-foreground">
                  <p>
                    {teams.home}: {t("shotsOnTarget")}{" "}
                    <b className="text-foreground">
                      {performance.home.shotsOnTargetFor?.toFixed(1) ?? "—"}
                    </b>{" "}
                    · {t("possession")}{" "}
                    <b className="text-foreground">
                      {performance.home.possession?.toFixed(0) ?? "—"}%
                    </b>
                  </p>
                  <p>
                    {teams.away}: {t("shotsOnTarget")}{" "}
                    <b className="text-foreground">
                      {performance.away.shotsOnTargetFor?.toFixed(1) ?? "—"}
                    </b>{" "}
                    · {t("possession")}{" "}
                    <b className="text-foreground">
                      {performance.away.possession?.toFixed(0) ?? "—"}%
                    </b>
                  </p>
                  <p>
                    {teams.home}: {t("bigChances")}{" "}
                    <b className="text-foreground">
                      {performance.home.bigChancesFor?.toFixed(1) ?? "—"}
                    </b>
                  </p>
                  <p>
                    {teams.away}: {t("bigChances")}{" "}
                    <b className="text-foreground">
                      {performance.away.bigChancesFor?.toFixed(1) ?? "—"}
                    </b>
                  </p>
                </div>
              </div>
            )}

            {injuries.length > 0 && (
              <div>
                <p className="font-semibold">{t("availability")}</p>
                <ul className="mt-1 space-y-1 text-muted-foreground">
                  {injuries.slice(0, 6).map((item, index) => (
                    <li key={`${item.team}-${item.player}-${index}`}>
                      {item.team === "home" ? teams.home : teams.away}: {item.player} ·{" "}
                      {t(`injuryStatus.${item.status}`)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {lineups.length > 0 && (
              <p className="text-muted-foreground">
                {t("lineups")}:{" "}
                {lineups
                  .map(
                    (item) =>
                      `${item.team === "home" ? teams.home : teams.away} ${item.formation ?? t("formationPending")} (${t(`lineupStatus.${item.status}`)})`,
                  )
                  .join(" · ")}
              </p>
            )}

            {tactics &&
              (tactics.homeStyle ||
                tactics.awayStyle ||
                tactics.homeFormation ||
                tactics.awayFormation) && (
                <p className="text-muted-foreground">
                  {t("tactics")}:{" "}
                  {[
                    tactics.homeStyle && `${teams.home}: ${tactics.homeStyle}`,
                    tactics.awayStyle && `${teams.away}: ${tactics.awayStyle}`,
                    tactics.homeFormation && `${teams.home} ${tactics.homeFormation}`,
                    tactics.awayFormation && `${teams.away} ${tactics.awayFormation}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}

            {news.length > 0 && (
              <div>
                <p className="font-semibold">{t("teamNews")}</p>
                <ul className="mt-1 space-y-1 text-muted-foreground">
                  {news.slice(0, 4).map((item, index) => (
                    <li key={`${item.team}-${index}`}>
                      {item.team === "home" ? teams.home : teams.away}: {item.summary}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {model.features.consensus && (
              <p className="text-muted-foreground">
                {t("consensusSummary", {
                  count: model.features.consensus.count,
                  home: percent(model.features.consensus.percentages.home),
                  draw: percent(model.features.consensus.percentages.draw),
                  away: percent(model.features.consensus.percentages.away),
                })}
              </p>
            )}

            {puntPicks && (
              <div className="rounded-lg border border-border p-2">
                <p className="font-semibold">{t("puntPicksResearch")}</p>
                <p className="mt-1 text-muted-foreground">
                  {t("researchLean", {
                    lean: t(`reads.${puntPicks.lean}`),
                    strength: puntPicks.strength,
                  })}
                </p>
                <p className="mt-1 text-muted-foreground">{puntPicks.summary}</p>
              </div>
            )}

            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
              {Object.entries(model.coverage)
                .filter(([key]) => key !== "total")
                .map(([key, value]) => (
                  <span key={key}>
                    {t(`coverageLabels.${key}`)} {Math.round(value)}%
                  </span>
                ))}
            </div>

            {model.features.sources.length > 0 && (
              <div>
                <p className="font-semibold">{t("sources")}</p>
                <ul className="mt-1 space-y-1">
                  {model.features.sources.slice(0, 5).map((source) => (
                    <li key={source.url}>
                      <a
                        className="text-primary underline underline-offset-2"
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {source.title}
                      </a>
                      <span className="ml-1 text-muted-foreground">({source.domain})</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              {t("modelDisclaimer", {
                generated: new Date(model.generatedAt).toLocaleString("en-ZA", {
                  timeZone: "Africa/Johannesburg",
                }),
              })}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-muted-foreground">{missing}</p>
        )}
      </div>

      {teams && competition && (
        <div className="col-span-full">
          <PolymarketOddsPanel
            homeTeam={teams.home}
            awayTeam={teams.away}
            competition={competition}
            {...(polymarketComparison !== undefined ? { comparison: polymarketComparison } : {})}
          />
        </div>
      )}
    </div>
  );
}

function ConfidenceDial({ value, label }: { value: number; label: string }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const progress = circumference * (1 - Math.max(0, Math.min(100, value)) / 100);
  return (
    <div className="relative size-16 shrink-0" role="img" aria-label={`${label}: ${value}%`}>
      <svg viewBox="0 0 64 64" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r={radius} fill="none" className="stroke-muted" strokeWidth="5" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          className="stroke-primary"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={progress}
        />
      </svg>
      <span
        className="absolute inset-0 grid place-items-center font-display text-sm font-extrabold tabular-nums"
        aria-hidden="true"
      >
        {value}%
      </span>
    </div>
  );
}
