import { describe, expect, it } from "vitest";

import { leagueGoalStats } from "./psl-stats";

const row = (team: string, position: number, played: number, gf: number, ga: number) => ({
  team,
  position,
  played,
  goals_for: gf,
  goals_against: ga,
});

describe("leagueGoalStats", () => {
  it("returns null before any match is played", () => {
    expect(leagueGoalStats([row("A", 1, 0, 0, 0)])).toBeNull();
    expect(leagueGoalStats([])).toBeNull();
  });

  it("ranks attack and defence per match played", () => {
    const stats = leagueGoalStats([
      row("Sundowns", 1, 12, 35, 10),
      row("Pirates", 2, 11, 23, 2),
      row("Richards Bay", 15, 12, 13, 24),
      row("Arrows", 16, 12, 7, 20),
    ])!;
    expect(stats.bestAttack.team).toBe("Sundowns");
    expect(stats.worstAttack.team).toBe("Arrows");
    expect(stats.bestDefence.team).toBe("Pirates");
    expect(stats.worstDefence.team).toBe("Richards Bay");
    expect(stats.bestAttack.scoredPerGame).toBe(2.92);
    expect(stats.totalGoals).toBe(78);
    expect(stats.matches).toBe(24);
    expect(stats.goalsPerMatch).toBe(3.25);
    expect(stats.teams.map((t) => t.position)).toEqual([1, 2, 15, 16]);
  });

  it("compares a team with a game in hand fairly", () => {
    const stats = leagueGoalStats([row("A", 1, 10, 20, 5), row("B", 2, 8, 18, 5)])!;
    expect(stats.bestAttack.team).toBe("B");
    expect(stats.worstDefence.team).toBe("B");
  });

  it("leaves out teams that haven't played", () => {
    const stats = leagueGoalStats([row("A", 1, 2, 3, 1), row("B", 2, 0, 0, 0)])!;
    expect(stats.teams.map((t) => t.team)).toEqual(["A"]);
  });
});
