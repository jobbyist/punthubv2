import { describe, expect, it } from "vitest";
import { simulateFantasyFixture, type SimulationPlayer } from "./fantasy-simulation";

const players: SimulationPlayer[] = [
  ...Array.from({ length: 18 }, (_, i) => ({ id: `h${i}`, clubId: "home", sport: "soccer" as const, position: i < 2 ? "GK" : i < 7 ? "DEF" : i < 13 ? "MID" : "FWD", overallRating: 60 + i, attributes: {} })),
  ...Array.from({ length: 18 }, (_, i) => ({ id: `a${i}`, clubId: "away", sport: "soccer" as const, position: i < 2 ? "GK" : i < 7 ? "DEF" : i < 13 ? "MID" : "FWD", overallRating: 65 + i, attributes: {} })),
];

describe("Fantasy Arena fictional match simulation", () => {
  it("is deterministic for the same fixture and seed", () => {
    const input = { fixtureId: "fixture-01", seed: "seed-01", sport: "soccer" as const, homeClubId: "home", awayClubId: "away", players };
    expect(simulateFantasyFixture(input)).toEqual(simulateFantasyFixture(input));
  });

  it("produces a valid scoreline and player lines", () => {
    const result = simulateFantasyFixture({ fixtureId: "fixture-02", seed: "seed-02", sport: "soccer", homeClubId: "home", awayClubId: "away", players });
    expect(result.homeScore).toBeGreaterThanOrEqual(0);
    expect(result.awayScore).toBeGreaterThanOrEqual(0);
    expect(result.playerLines).toHaveLength(36);
    expect(result.playerLines.every((line) => Number.isFinite(line.fantasyPoints))).toBe(true);
  });

  it("simulates rugby and basketball with finite player scores", () => {
    const rugbyPlayers = players.map((p) => ({ ...p, sport: "rugby" as const, position: "CENTRE" }));
    const basketballPlayers = players.map((p) => ({ ...p, sport: "basketball" as const, position: "G" }));
    for (const [sport, roster] of [["rugby", rugbyPlayers], ["basketball", basketballPlayers]] as const) {
      const result = simulateFantasyFixture({ fixtureId: `fixture-${sport}`, seed: "shared-seed", sport, homeClubId: "home", awayClubId: "away", players: roster });
      expect(result.playerLines.every((line) => Number.isFinite(line.fantasyPoints))).toBe(true);
      expect(result.homeScore).toBeGreaterThanOrEqual(0);
      expect(result.awayScore).toBeGreaterThanOrEqual(0);
    }
  });

  it("rejects fixtures with a missing club roster", () => {
    expect(() => simulateFantasyFixture({ fixtureId: "fixture-03", seed: "seed-03", sport: "soccer", homeClubId: "home", awayClubId: "missing", players })).toThrow("Both fictional clubs");
  });
});
