import { describe, expect, it } from "vitest";

import { buildMatchModel, MATCH_MODEL_VERSION, type MatchModelInput } from "./model-v2";

const fixture = {
  id: "00000000-0000-4000-8000-000000000001",
  home: "Arsenal",
  away: "Chelsea",
  competition: "Premier League",
  kickoffAt: "2026-12-20T20:00:00.000Z",
};

const history = [
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `arsenal-${i}`,
    competition: "Premier League",
    home: "Arsenal",
    away: `Opponent ${i}`,
    kickoff_at: `2026-12-${String(12 - i).padStart(2, "0")}T15:00:00.000Z`,
    home_score: 2,
    away_score: 0,
  })),
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `chelsea-${i}`,
    competition: "Premier League",
    home: "Opponent C${i}",
    away: "Chelsea",
    kickoff_at: `2026-12-${String(12 - i).padStart(2, "0")}T17:00:00.000Z`,
    home_score: 1,
    away_score: 1,
  })),
];

function input(overrides: Partial<MatchModelInput> = {}): MatchModelInput {
  return {
    fixture,
    history,
    standings: [
      { team: "Arsenal", played: 16, points: 38, synced_at: "2026-12-20T12:00:00Z" },
      { team: "Chelsea", played: 16, points: 25, synced_at: "2026-12-20T12:00:00Z" },
      { team: "Other", played: 16, points: 20, synced_at: "2026-12-20T12:00:00Z" },
    ],
    research: null,
    consensus: null,
    puntPicks: null,
    polymarketQuotes: [],
    now: new Date("2026-12-20T18:00:00Z"),
    ...overrides,
  };
}

describe("buildMatchModel", () => {
  it("produces a versioned probability distribution from verified historical results", () => {
    const model = buildMatchModel(input());
    expect(model?.version).toBe(MATCH_MODEL_VERSION);
    expect(
      model?.probabilities.home + model!.probabilities.draw + model!.probabilities.away,
    ).toBeCloseTo(1, 3);
    expect(model?.expectedGoals.home).toBeGreaterThan(model?.expectedGoals.away ?? 0);
    expect(model?.read).toBe("home");
    expect(model?.confidenceMeaning).toBe("evidence_strength_not_win_probability");
  });

  it("requires at least three verified prior results for both teams", () => {
    expect(buildMatchModel(input({ history: history.slice(0, 2) }))).toBeNull();
  });

  it("uses source-backed xG and confirmed absences in expected-goal calculations", () => {
    const research = {
      researchedAt: "2026-12-20T17:00:00Z",
      xg: {
        homeFor: 2.4,
        homeAgainst: 0.8,
        awayFor: 1.1,
        awayAgainst: 1.7,
        homeSample: 8,
        awaySample: 8,
        sourceIndex: 0,
      },
      performance: {
        home: {
          shotsFor: 15,
          shotsAgainst: 8,
          shotsOnTargetFor: 7,
          shotsOnTargetAgainst: 2,
          possession: 64,
          bigChancesFor: 3,
          bigChancesAgainst: 1,
        },
        away: {
          shotsFor: 9,
          shotsAgainst: 14,
          shotsOnTargetFor: 3,
          shotsOnTargetAgainst: 6,
          possession: 36,
          bigChancesFor: 1,
          bigChancesAgainst: 3,
        },
        sampleSize: 8,
        sourceIndex: 0,
      },
      injuries: [],
      lineups: [
        { team: "home" as const, status: "confirmed" as const, formation: "4-3-3", sourceIndex: 0 },
      ],
      teamNews: [],
      tactics: {
        homeStyle: "high press",
        awayStyle: "counter attack",
        homeFormation: "4-3-3",
        awayFormation: "4-2-3-1",
        explicitEdge: "neutral" as const,
        sourceIndex: 0,
      },
      sources: [
        {
          title: "Verified match report",
          url: "https://www.bbc.com/sport/football",
          domain: "bbc.com",
        },
      ],
    };
    const baseline = buildMatchModel(input({ research }))!;
    const enriched = buildMatchModel(
      input({
        research: {
          ...research,
          injuries: [
            {
              team: "home" as const,
              player: "Arsenal starter",
              status: "out" as const,
              role: "key_starter" as const,
              sourceIndex: 0,
            },
          ],
          teamNews: [
            {
              team: "home" as const,
              category: "injury" as const,
              summary: "A key starter is unavailable.",
              sourceIndex: 0,
            },
          ],
          tactics: { ...research.tactics, explicitEdge: "away" as const },
        },
      }),
    )!;
    expect(enriched.expectedGoals.home).toBeLessThan(baseline.expectedGoals.home);
    expect(enriched.expectedGoals.away).toBeGreaterThan(baseline.expectedGoals.away);
    expect(enriched.features.injuries).toHaveLength(1);
    expect(enriched.coverage.xg).toBe(100);
    expect(enriched.coverage.performance).toBe(100);
  });

  it("blends a fresh source-backed PuntPicks research lean at a capped weight", () => {
    const baseline = buildMatchModel(input())!;
    const researched = buildMatchModel(
      input({
        puntPicks: {
          lean: "away",
          strength: 100,
          summary: "Two-source research leans away.",
          researchedAt: "2026-12-20T17:00:00Z",
          sources: [
            { title: "BBC", url: "https://www.bbc.com/sport/football", domain: "bbc.com" },
            { title: "ESPN", url: "https://www.espn.com/soccer/", domain: "espn.com" },
          ],
        },
      }),
    )!;
    expect(researched.probabilities.away).toBeGreaterThan(baseline.probabilities.away);
    expect(researched.coverage.puntPicks).toBe(100);
    expect(researched.features.puntPicks?.sources).toHaveLength(2);
  });

  it("blends only aggregated consensus and complete Polymarket 1X2 quotes", () => {
    const baseline = buildMatchModel(input())!;
    const withConsensus = buildMatchModel(
      input({
        consensus: { count: 30, home: 3, draw: 9, away: 18 },
      }),
    )!;
    expect(withConsensus.probabilities.away).toBeGreaterThan(baseline.probabilities.away);
    expect(withConsensus.coverage.consensus).toBe(100);
  });

  it("does not use a partial market quote set", () => {
    const model = buildMatchModel(
      input({
        polymarketQuotes: [
          {
            providerKey: "polymarket",
            providerName: "Polymarket",
            sourceKind: "prediction_market",
            fixtureId: fixture.id,
            marketType: "match_result",
            selectionKey: "home",
            sourcePrice: 0.6,
            priceFormat: "probability",
            impliedProbability: 0.6,
            decimalEquivalent: 1.6667,
            priceBasis: "midpoint",
            sourceTimestamp: "2026-12-20T17:00:00Z",
            observedAt: "2026-12-20T17:00:00Z",
            volume24h: 1000,
            liquidity: 2000,
            spread: 0.02,
          },
        ],
      }),
    )!;
    expect(model.features.market).toBeNull();
    expect(model.coverage.market).toBe(0);
  });

  it("ignores results on or after kick-off and duplicate stored rows", () => {
    const duplicate = history[0]!;
    const future = { ...history[1]!, kickoff_at: fixture.kickoffAt };
    const model = buildMatchModel(input({ history: [...history, duplicate, future] }));
    expect(model?.home.played).toBeLessThanOrEqual(8);
  });
});
