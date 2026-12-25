import type { OddsProviderQuote } from "@/lib/pfie/markets/types";

export const MATCH_MODEL_VERSION = "puntr-match-v2.0.0";
export const MATCH_MODEL_MIN_RESULTS = 3;
const MAX_HISTORY = 10;
const HOME_ADVANTAGE = 1.06;
const EVEN_GAP = 0.045;

export type MatchSide = "home" | "away";
export type MatchRead = "home" | "draw" | "away" | "even";

export interface MatchResultRow {
  id: string;
  competition: string;
  home: string;
  away: string;
  kickoff_at: string;
  home_score: number | null;
  away_score: number | null;
}

export interface StandingsRow {
  team: string;
  played: number;
  points: number;
  synced_at: string | null;
}

export interface ExtractedInjury {
  team: MatchSide;
  player: string;
  status: "out" | "doubtful" | "available";
  role: "key_starter" | "starter" | "rotation" | "unknown";
  sourceIndex: number;
}

export interface ExtractedLineup {
  team: MatchSide;
  status: "confirmed" | "projected";
  formation: string | null;
  sourceIndex: number;
}

export interface ExtractedTeamNews {
  team: MatchSide;
  category: "injury" | "suspension" | "manager" | "travel" | "motivation" | "other";
  summary: string;
  sourceIndex: number;
}

export interface ExtractedXg {
  homeFor: number | null;
  homeAgainst: number | null;
  awayFor: number | null;
  awayAgainst: number | null;
  homeSample: number | null;
  awaySample: number | null;
  sourceIndex: number | null;
}

export interface ExtractedTeamPerformance {
  shotsFor: number | null;
  shotsAgainst: number | null;
  shotsOnTargetFor: number | null;
  shotsOnTargetAgainst: number | null;
  possession: number | null;
  bigChancesFor: number | null;
  bigChancesAgainst: number | null;
}

export interface ExtractedPerformance {
  home: ExtractedTeamPerformance;
  away: ExtractedTeamPerformance;
  sampleSize: number;
  sourceIndex: number;
}

export interface ExtractedTactics {
  homeStyle: string | null;
  awayStyle: string | null;
  homeFormation: string | null;
  awayFormation: string | null;
  explicitEdge: "home" | "away" | "neutral" | null;
  sourceIndex: number | null;
}

export interface MatchResearch {
  researchedAt: string | null;
  xg: ExtractedXg | null;
  performance: ExtractedPerformance | null;
  injuries: ExtractedInjury[];
  lineups: ExtractedLineup[];
  teamNews: ExtractedTeamNews[];
  tactics: ExtractedTactics | null;
  sources: { title: string; url: string; domain: string }[];
}

export interface ConsensusSignal {
  count: number;
  home: number;
  draw: number;
  away: number;
}

export interface PuntPicksSignal {
  lean: "home" | "draw" | "away";
  strength: number;
  summary: string;
  researchedAt: string;
  sources: { title: string; url: string; domain: string }[];
}

export interface MatchModelInput {
  fixture: {
    id: string;
    home: string;
    away: string;
    competition: string;
    kickoffAt: string;
  };
  history: MatchResultRow[];
  standings: StandingsRow[];
  research: MatchResearch | null;
  consensus: ConsensusSignal | null;
  puntPicks: PuntPicksSignal | null;
  polymarketQuotes: OddsProviderQuote[];
  now?: Date;
}

export interface TeamModelSummary {
  played: number;
  goalsFor: number;
  goalsAgainst: number;
  form: string;
  strengthIndex: number | null;
  latestResultAt: string | null;
}

export interface MatchModelCoverage {
  historical: number;
  opponentStrength: number;
  xg: number;
  performance: number;
  teamNews: number;
  lineups: number;
  headToHead: number;
  consensus: number;
  puntPicks: number;
  market: number;
  tactics: number;
  total: number;
}

export interface MatchModelV2 {
  version: string;
  read: MatchRead;
  confidence: number;
  confidenceMeaning: "evidence_strength_not_win_probability";
  probabilities: { home: number; draw: number; away: number };
  expectedGoals: { home: number; away: number };
  coverage: MatchModelCoverage;
  home: TeamModelSummary;
  away: TeamModelSummary;
  features: {
    xg: ExtractedXg | null;
    performance: ExtractedPerformance | null;
    injuries: ExtractedInjury[];
    lineups: ExtractedLineup[];
    teamNews: ExtractedTeamNews[];
    tactics: ExtractedTactics | null;
    headToHead: { played: number; homeWins: number; draws: number; awayWins: number };
    consensus:
      (ConsensusSignal & { percentages: { home: number; draw: number; away: number } }) | null;
    puntPicks: PuntPicksSignal | null;
    market: { home: number; draw: number; away: number } | null;
    sourceCount: number;
    sources: { title: string; url: string; domain: string }[];
    researchedAt: string | null;
  };
  generatedAt: string;
}

const norm = (value: string) => value.trim().toLocaleLowerCase();
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number, digits = 3) => Number(value.toFixed(digits));

function dedupeHistory(rows: MatchResultRow[], kickoff: number): MatchResultRow[] {
  const seen = new Set<string>();
  return rows
    .filter((row) => {
      const at = Date.parse(row.kickoff_at);
      if (
        row.home_score === null ||
        row.away_score === null ||
        !Number.isFinite(at) ||
        at >= kickoff
      )
        return false;
      const key = [norm(row.home), norm(row.away), row.kickoff_at.slice(0, 10)].join("|");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => Date.parse(b.kickoff_at) - Date.parse(a.kickoff_at));
}

function leagueStrength(rows: StandingsRow[]): { averagePpg: number; byTeam: Map<string, number> } {
  const valid = rows.filter((row) => row.played > 0 && Number.isFinite(row.points));
  if (!valid.length) return { averagePpg: 0, byTeam: new Map() };
  const byTeam = new Map(valid.map((row) => [norm(row.team), row.points / row.played]));
  const averagePpg = valid.reduce((sum, row) => sum + row.points / row.played, 0) / valid.length;
  return { averagePpg, byTeam };
}

function teamSummary(
  rows: MatchResultRow[],
  team: string,
  strength: ReturnType<typeof leagueStrength>,
): TeamModelSummary {
  const key = norm(team);
  const matches = rows
    .filter((row) => norm(row.home) === key || norm(row.away) === key)
    .slice(0, MAX_HISTORY);
  let weightTotal = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;
  const form: string[] = [];
  for (const [index, row] of matches.entries()) {
    const isHome = norm(row.home) === key;
    const scored = (isHome ? row.home_score : row.away_score) as number;
    const conceded = (isHome ? row.away_score : row.home_score) as number;
    const opponent = isHome ? row.away : row.home;
    const opponentPpg = strength.byTeam.get(norm(opponent));
    const opponentIndex =
      opponentPpg !== undefined && strength.averagePpg > 0 ? opponentPpg / strength.averagePpg : 1;
    const scoredAdjustment = clamp(1 + (opponentIndex - 1) * 0.08, 0.9, 1.1);
    const concededAdjustment = clamp(1 - (opponentIndex - 1) * 0.08, 0.9, 1.1);
    const weight = Math.pow(0.9, index);
    weightTotal += weight;
    goalsFor += scored * scoredAdjustment * weight;
    goalsAgainst += conceded * concededAdjustment * weight;
    form.push(scored > conceded ? "W" : scored < conceded ? "L" : "D");
  }
  const ppg = strength.byTeam.get(key);
  return {
    played: matches.length,
    goalsFor: weightTotal ? round(goalsFor / weightTotal, 2) : 0,
    goalsAgainst: weightTotal ? round(goalsAgainst / weightTotal, 2) : 0,
    form: form.join(""),
    strengthIndex:
      ppg !== undefined && strength.averagePpg > 0 ? round(ppg / strength.averagePpg, 2) : null,
    latestResultAt: matches[0]?.kickoff_at ?? null,
  };
}

function poisson(mean: number): number[] {
  const values = [Math.exp(-mean)];
  for (let goals = 1; goals <= 10; goals += 1) {
    values.push(((values[goals - 1] ?? 0) * mean) / goals);
  }
  return values;
}

function probabilities(homeGoals: number, awayGoals: number) {
  const home = poisson(homeGoals);
  const away = poisson(awayGoals);
  const result = { home: 0, draw: 0, away: 0 };
  home.forEach((homeP, homeScore) =>
    away.forEach((awayP, awayScore) => {
      result[homeScore > awayScore ? "home" : homeScore < awayScore ? "away" : "draw"] +=
        homeP * awayP;
    }),
  );
  const total = result.home + result.draw + result.away;
  return {
    home: result.home / total,
    draw: result.draw / total,
    away: result.away / total,
  };
}

function h2hSummary(rows: MatchResultRow[], home: string, away: string) {
  const h = norm(home);
  const a = norm(away);
  const meetings = rows
    .filter(
      (row) =>
        (norm(row.home) === h && norm(row.away) === a) ||
        (norm(row.home) === a && norm(row.away) === h),
    )
    .slice(0, 5);
  let homeWins = 0,
    draws = 0,
    awayWins = 0;
  for (const row of meetings) {
    const homeScore = row.home_score as number;
    const awayScore = row.away_score as number;
    const homeWasHome = norm(row.home) === h;
    const homeWon = homeWasHome ? homeScore > awayScore : awayScore > homeScore;
    const awayWon = homeWasHome ? awayScore > homeScore : homeScore > awayScore;
    if (homeWon) homeWins += 1;
    else if (awayWon) awayWins += 1;
    else draws += 1;
  }
  return { played: meetings.length, homeWins, draws, awayWins };
}

function marketDistribution(quotes: OddsProviderQuote[]) {
  const bySelection = new Map(
    quotes
      .filter((quote) => quote.providerKey === "polymarket" && quote.marketType === "match_result")
      .map((quote) => [quote.selectionKey, quote.impliedProbability]),
  );
  const home = bySelection.get("home");
  const draw = bySelection.get("draw");
  const away = bySelection.get("away");
  if (home === undefined || draw === undefined || away === undefined) return null;
  const sum = home + draw + away;
  if (!(sum > 0)) return null;
  return { home: home / sum, draw: draw / sum, away: away / sum };
}

function consensusDistribution(signal: ConsensusSignal | null) {
  if (!signal || signal.count < 5) return null;
  const sum = signal.home + signal.draw + signal.away;
  if (!sum) return null;
  return {
    ...signal,
    percentages: {
      home: signal.home / sum,
      draw: signal.draw / sum,
      away: signal.away / sum,
    },
  };
}

function injuryPenalty(injuries: ExtractedInjury[], side: MatchSide): number {
  return Math.min(
    0.35,
    injuries
      .filter((injury) => injury.team === side && injury.status !== "available")
      .reduce((sum, injury) => {
        const roleWeight =
          injury.role === "key_starter"
            ? 0.12
            : injury.role === "starter"
              ? 0.07
              : injury.role === "rotation"
                ? 0.025
                : 0;
        return sum + roleWeight * (injury.status === "doubtful" ? 0.5 : 1);
      }, 0),
  );
}

function coverageScore(input: {
  home: TeamModelSummary;
  away: TeamModelSummary;
  xg: ExtractedXg | null;
  performance: ExtractedPerformance | null;
  research: MatchResearch | null;
  h2hPlayed: number;
  consensusCount: number;
  puntPicksAvailable: boolean;
  market: ReturnType<typeof marketDistribution>;
}) {
  const historical =
    (Math.min(input.home.played, input.away.played, MAX_HISTORY) / MAX_HISTORY) * 100;
  const opponentStrength =
    input.home.strengthIndex !== null && input.away.strengthIndex !== null ? 100 : 0;
  const xg =
    input.xg && (input.xg.homeSample ?? 0) >= 3 && (input.xg.awaySample ?? 0) >= 3 ? 100 : 0;
  const performance = input.performance && input.performance.sampleSize >= 3 ? 100 : 0;
  const teamNews = input.research && input.research.teamNews.length > 0 ? 100 : 0;
  const lineups = input.research?.lineups.length
    ? input.research.lineups.length >= 2 &&
      input.research.lineups.every((lineup) => lineup.status === "confirmed")
      ? 100
      : 60
    : 0;
  const headToHead = (Math.min(input.h2hPlayed, 5) / 5) * 100;
  const consensus = (Math.min(input.consensusCount, 30) / 30) * 100;
  const puntPicks = input.puntPicksAvailable ? 100 : 0;
  const market = input.market ? 100 : 0;
  const tactics =
    input.research?.tactics &&
    (input.research.tactics.homeStyle || input.research.tactics.awayStyle)
      ? 100
      : 0;
  const weights = {
    historical: 16,
    opponentStrength: 8,
    xg: 13,
    performance: 8,
    teamNews: 13,
    lineups: 8,
    headToHead: 5,
    consensus: 8,
    puntPicks: 8,
    market: 8,
    tactics: 5,
  };
  const parts = {
    historical,
    opponentStrength,
    xg,
    performance,
    teamNews,
    lineups,
    headToHead,
    consensus,
    puntPicks,
    market,
    tactics,
  };
  const total = Object.entries(parts).reduce(
    (sum, [key, value]) => sum + (value * weights[key as keyof typeof weights]) / 100,
    0,
  );
  return {
    ...Object.fromEntries(Object.entries(parts).map(([key, value]) => [key, Math.round(value)])),
    total: Math.round(total),
  } as MatchModelCoverage;
}

export function buildMatchModel(input: MatchModelInput): MatchModelV2 | null {
  const kickoff = Date.parse(input.fixture.kickoffAt);
  if (!Number.isFinite(kickoff)) return null;
  const history = dedupeHistory(input.history, kickoff);
  const strength = leagueStrength(input.standings);
  const homeRows = history.filter(
    (row) =>
      norm(row.home) === norm(input.fixture.home) || norm(row.away) === norm(input.fixture.home),
  );
  const awayRows = history.filter(
    (row) =>
      norm(row.home) === norm(input.fixture.away) || norm(row.away) === norm(input.fixture.away),
  );
  const home = teamSummary(homeRows, input.fixture.home, strength);
  const away = teamSummary(awayRows, input.fixture.away, strength);
  if (home.played < MATCH_MODEL_MIN_RESULTS || away.played < MATCH_MODEL_MIN_RESULTS) return null;

  const research = input.research;
  const xg = research?.xg ?? null;
  const performance = research?.performance ?? null;
  const h2h = h2hSummary(history, input.fixture.home, input.fixture.away);
  const consensus = consensusDistribution(input.consensus);
  const market = marketDistribution(input.polymarketQuotes);
  const xgHomeAvailable =
    xg && xg.homeFor !== null && xg.awayAgainst !== null && (xg.homeSample ?? 0) >= 3;
  const xgAwayAvailable =
    xg && xg.awayFor !== null && xg.homeAgainst !== null && (xg.awaySample ?? 0) >= 3;

  let expectedHome = (home.goalsFor + away.goalsAgainst) / 2;
  let expectedAway = (away.goalsFor + home.goalsAgainst) / 2;
  if (xgHomeAvailable && xg) {
    expectedHome =
      expectedHome * 0.4 + (((xg.homeFor as number) + (xg.awayAgainst as number)) / 2) * 0.6;
  }
  if (xgAwayAvailable && xg) {
    expectedAway =
      expectedAway * 0.4 + (((xg.awayFor as number) + (xg.homeAgainst as number)) / 2) * 0.6;
  }
  if (performance && performance.sampleSize >= 3) {
    const homeShotsOnTarget =
      ((performance.home.shotsOnTargetFor ?? 4) + (performance.away.shotsOnTargetAgainst ?? 4)) / 2;
    const awayShotsOnTarget =
      ((performance.away.shotsOnTargetFor ?? 4) + (performance.home.shotsOnTargetAgainst ?? 4)) / 2;
    const homeBigChances =
      ((performance.home.bigChancesFor ?? 1) + (performance.away.bigChancesAgainst ?? 1)) / 2;
    const awayBigChances =
      ((performance.away.bigChancesFor ?? 1) + (performance.home.bigChancesAgainst ?? 1)) / 2;
    expectedHome +=
      clamp((homeShotsOnTarget - 4) * 0.025, -0.15, 0.15) +
      clamp((homeBigChances - 1) * 0.06, -0.12, 0.12);
    expectedAway +=
      clamp((awayShotsOnTarget - 4) * 0.025, -0.15, 0.15) +
      clamp((awayBigChances - 1) * 0.06, -0.12, 0.12);
  }

  const homeStrength = home.strengthIndex ?? 1;
  const awayStrength = away.strengthIndex ?? 1;
  expectedHome *= clamp(1 + (homeStrength - awayStrength) * 0.035, 0.92, 1.08) * HOME_ADVANTAGE;
  expectedAway *= clamp(1 + (awayStrength - homeStrength) * 0.035, 0.92, 1.08);

  const injuries = research?.injuries ?? [];
  expectedHome -= injuryPenalty(injuries, "home");
  expectedAway -= injuryPenalty(injuries, "away");
  if (h2h.played >= 3) {
    const h2hEdge = (h2h.homeWins - h2h.awayWins) / h2h.played;
    expectedHome += h2hEdge * 0.06;
    expectedAway -= h2hEdge * 0.06;
  }
  if (research?.tactics?.explicitEdge === "home") expectedHome += 0.05;
  if (research?.tactics?.explicitEdge === "away") expectedAway += 0.05;
  expectedHome = round(clamp(expectedHome, 0.15, 4.5), 2);
  expectedAway = round(clamp(expectedAway, 0.15, 4.5), 2);

  let probs = probabilities(expectedHome, expectedAway);
  if (consensus && consensus.count >= 15) {
    probs = {
      home: probs.home * 0.9 + consensus.percentages.home * 0.1,
      draw: probs.draw * 0.9 + consensus.percentages.draw * 0.1,
      away: probs.away * 0.9 + consensus.percentages.away * 0.1,
    };
  }
  if (input.puntPicks) {
    const researchWeight = clamp(input.puntPicks.strength / 100, 0, 1) * 0.05;
    const researchDistribution = {
      home: input.puntPicks.lean === "home" ? 1 : 0,
      draw: input.puntPicks.lean === "draw" ? 1 : 0,
      away: input.puntPicks.lean === "away" ? 1 : 0,
    };
    probs = {
      home: probs.home * (1 - researchWeight) + researchDistribution.home * researchWeight,
      draw: probs.draw * (1 - researchWeight) + researchDistribution.draw * researchWeight,
      away: probs.away * (1 - researchWeight) + researchDistribution.away * researchWeight,
    };
  }
  if (market) {
    probs = {
      home: probs.home * 0.85 + market.home * 0.15,
      draw: probs.draw * 0.85 + market.draw * 0.15,
      away: probs.away * 0.85 + market.away * 0.15,
    };
  }
  const total = probs.home + probs.draw + probs.away;
  probs = {
    home: round(probs.home / total, 4),
    draw: round(probs.draw / total, 4),
    away: round(probs.away / total, 4),
  };
  const ranked = (Object.entries(probs) as [Exclude<MatchRead, "even">, number][]).sort(
    (a, b) => b[1] - a[1],
  );
  const gap = (ranked[0]?.[1] ?? 0) - (ranked[1]?.[1] ?? 0);
  const read: MatchRead = gap < EVEN_GAP ? "even" : (ranked[0]?.[0] ?? "even");
  const sourceMap = new Map<string, { title: string; url: string; domain: string }>();
  for (const source of [...(research?.sources ?? []), ...(input.puntPicks?.sources ?? [])]) {
    sourceMap.set(source.url, source);
  }
  const modelSources = [...sourceMap.values()];
  const coverage = coverageScore({
    home,
    away,
    xg,
    performance,
    research,
    h2hPlayed: h2h.played,
    consensusCount: input.consensus?.count ?? 0,
    puntPicksAvailable: Boolean(input.puntPicks),
    market,
  });
  const separation = clamp(gap / 0.35, 0, 1) * 100;
  let confidence = Math.round(coverage.total * 0.65 + separation * 0.35);
  const now = input.now ?? new Date();
  const oldestRecent = Math.min(
    home.latestResultAt ? Date.parse(home.latestResultAt) : 0,
    away.latestResultAt ? Date.parse(away.latestResultAt) : 0,
  );
  if (oldestRecent && now.getTime() - oldestRecent > 60 * 86_400_000)
    confidence = Math.round(confidence * 0.8);
  if (research?.researchedAt && now.getTime() - Date.parse(research.researchedAt) > 36 * 3_600_000)
    confidence = Math.round(confidence * 0.85);

  return {
    version: MATCH_MODEL_VERSION,
    read,
    confidence: clamp(confidence, 0, 100),
    confidenceMeaning: "evidence_strength_not_win_probability",
    probabilities: probs,
    expectedGoals: { home: expectedHome, away: expectedAway },
    coverage,
    home,
    away,
    features: {
      xg,
      performance,
      injuries,
      lineups: research?.lineups ?? [],
      teamNews: research?.teamNews ?? [],
      tactics: research?.tactics ?? null,
      headToHead: h2h,
      consensus,
      puntPicks: input.puntPicks,
      market,
      sourceCount: modelSources.length,
      sources: modelSources,
      researchedAt: research?.researchedAt ?? input.puntPicks?.researchedAt ?? null,
    },
    generatedAt: now.toISOString(),
  };
}
