/** Attack and defence numbers for a league, worked out from its verified table rows (league_standings). */

export interface TableRowLike {
  team: string;
  position: number;
  played: number;
  goals_for: number;
  goals_against: number;
}

export interface TeamGoals {
  team: string;
  position: number;
  played: number;
  scored: number;
  conceded: number;
  /** Goals scored per match played, to two decimals. */
  scoredPerGame: number;
  /** Goals conceded per match played, to two decimals. */
  concededPerGame: number;
}

export interface LeagueGoalStats {
  teams: TeamGoals[];
  bestAttack: TeamGoals;
  worstAttack: TeamGoals;
  bestDefence: TeamGoals;
  worstDefence: TeamGoals;
  totalGoals: number;
  matches: number;
  /** Goals per match across the league, to two decimals. */
  goalsPerMatch: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function rate(goals: number, played: number): number {
  return played > 0 ? round2(goals / played) : 0;
}

/**
 * Ranks attack by goals per match (then total goals, then table position) so a side with a game in hand is compared
 * fairly. Returns null when the table has no matches played yet.
 */
export function leagueGoalStats(rows: readonly TableRowLike[]): LeagueGoalStats | null {
  const teams: TeamGoals[] = rows
    .filter((r) => r.played > 0)
    .map((r) => ({
      team: r.team,
      position: r.position,
      played: r.played,
      scored: r.goals_for,
      conceded: r.goals_against,
      scoredPerGame: rate(r.goals_for, r.played),
      concededPerGame: rate(r.goals_against, r.played),
    }));
  if (teams.length === 0) return null;
  const byAttack = [...teams].sort(
    (a, b) =>
      b.scored / b.played - a.scored / a.played || b.scored - a.scored || a.position - b.position,
  );
  const byDefence = [...teams].sort(
    (a, b) =>
      a.conceded / a.played - b.conceded / b.played ||
      a.conceded - b.conceded ||
      a.position - b.position,
  );
  const totalGoals = teams.reduce((sum, t) => sum + t.scored, 0);
  const appearances = teams.reduce((sum, t) => sum + t.played, 0);
  const matches = Math.round(appearances / 2);
  return {
    teams: [...teams].sort((a, b) => a.position - b.position),
    bestAttack: byAttack[0]!,
    worstAttack: byAttack[byAttack.length - 1]!,
    bestDefence: byDefence[0]!,
    worstDefence: byDefence[byDefence.length - 1]!,
    totalGoals,
    matches,
    goalsPerMatch: matches > 0 ? round2(totalGoals / matches) : 0,
  };
}
