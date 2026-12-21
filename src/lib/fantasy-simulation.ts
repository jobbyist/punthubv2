export type FantasySimulationSport = "soccer" | "rugby" | "basketball";

export interface SimulationPlayer {
  id: string;
  clubId: string;
  sport: FantasySimulationSport;
  position: string;
  overallRating: number;
  attributes: Record<string, number>;
}

export interface SimulatedPlayerLine {
  playerId: string;
  clubId: string;
  stats: Record<string, number | boolean>;
  fantasyPoints: number;
}

export interface SimulatedEvent {
  sequence: number;
  minute: number;
  type: string;
  clubId: string;
  playerId: string | null;
  secondaryPlayerId: string | null;
  data: Record<string, string | number | boolean>;
}

export interface SimulatedFixtureResult {
  simulationVersion: string;
  homeScore: number;
  awayScore: number;
  events: SimulatedEvent[];
  playerLines: SimulatedPlayerLine[];
}

const VERSION = "puntr-sim-0.1";
const SCORING_VERSION = "puntr-fantasy-points-0.1";

function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    state ^= seed.charCodeAt(i);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)]!;
}

function ratingFactor(player: SimulationPlayer): number {
  return Math.max(0.55, Math.min(1.35, player.overallRating / 75));
}

function pointsFor(sport: FantasySimulationSport, stats: Record<string, number | boolean>, position: string): number {
  const n = (key: string) => typeof stats[key] === "number" ? stats[key] as number : 0;
  if (sport === "soccer") {
    return n("goals") * 5 + n("assists") * 3 + n("shots") * 0.5 +
      n("key_passes") + n("tackles") * 0.5 + n("saves") * 1.5 +
      (stats.clean_sheet === true && ["GK", "DEF"].includes(position) ? 4 : 0) -
      n("yellow_cards") - n("red_cards") * 3;
  }
  if (sport === "rugby") {
    return n("tries") * 5 + n("conversions") * 2 + n("penalties") * 3 +
      n("tackles") * 0.5 + n("metres") * 0.1 + n("turnovers") * 2 -
      n("yellow_cards") - n("red_cards") * 3;
  }
  return n("points") + n("rebounds") * 1.2 + n("assists") * 1.5 +
    n("steals") * 3 + n("blocks") * 3 + n("three_pointers") * 0.5 -
    n("turnovers");
}

export function simulateFantasyFixture(input: {
  fixtureId: string;
  seed: string;
  sport: FantasySimulationSport;
  homeClubId: string;
  awayClubId: string;
  players: SimulationPlayer[];
}): SimulatedFixtureResult {
  if (input.players.some((player) => player.sport !== input.sport)) throw new Error("All players must match the fixture sport.");
  if (new Set(input.players.map((player) => player.id)).size !== input.players.length) throw new Error("A player can only appear once in a fixture.");
  const random = seededRandom(input.seed + ":" + input.fixtureId + ":" + VERSION);
  const home = input.players.filter((p) => p.clubId === input.homeClubId);
  const away = input.players.filter((p) => p.clubId === input.awayClubId);
  if (home.length === 0 || away.length === 0) throw new Error("Both fictional clubs need an active player roster.");

  const events: SimulatedEvent[] = [];
  const lines = new Map<string, SimulatedPlayerLine>();
  const addLine = (player: SimulationPlayer) => {
    if (!lines.has(player.id)) lines.set(player.id, { playerId: player.id, clubId: player.clubId, stats: {}, fantasyPoints: 0 });
    return lines.get(player.id)!;
  };
  const event = (minute: number, type: string, clubId: string, playerId: string | null, data: Record<string, string | number | boolean> = {}, secondaryPlayerId: string | null = null) => {
    events.push({ sequence: events.length + 1, minute, type, clubId, playerId, secondaryPlayerId, data });
  };
  const goals = (players: SimulationPlayer[], clubId: string, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const weighted = players.flatMap((p) => Array.from({ length: Math.max(1, Math.round(ratingFactor(p) * 4)) }, () => p));
      const scorer = pick(weighted, random);
      const scorerLine = addLine(scorer);
      scorerLine.stats.goals = (scorerLine.stats.goals ?? 0) + 1;
      const assistPool = players.filter((p) => p.id !== scorer.id);
      const assister = assistPool.length && random() > 0.25 ? pick(assistPool, random) : null;
      if (assister) {
        const line = addLine(assister);
        line.stats.assists = (line.stats.assists ?? 0) + 1;
      }
      event(1 + Math.floor(random() * 90), "goal", clubId, scorer.id, { assisted: Boolean(assister) }, assister?.id ?? null);
    }
  };

  let homeScore = 0;
  let awayScore = 0;
  if (input.sport === "soccer") {
    const strength = (players: SimulationPlayer[]) => players.reduce((sum, p) => sum + p.overallRating, 0) / players.length;
    const homeLambda = Math.max(0.25, Math.min(3.2, 1.35 + (strength(home) - strength(away)) / 45 + 0.18));
    const awayLambda = Math.max(0.2, Math.min(2.8, 1.15 + (strength(away) - strength(home)) / 45));
    const sampleGoals = (lambda: number) => {
      let count = 0;
      let probability = Math.exp(-lambda);
      let cumulative = probability;
      const roll = random();
      while (roll > cumulative && count < 6) {
        count += 1;
        probability *= lambda / count;
        cumulative += probability;
      }
      return count;
    };
    homeScore = sampleGoals(homeLambda);
    awayScore = sampleGoals(awayLambda);
    goals(home, input.homeClubId, homeScore);
    goals(away, input.awayClubId, awayScore);
    for (const player of input.players) {
      const line = addLine(player);
      line.stats.shots = Math.floor(random() * (player.position === "FWD" ? 4 : 2));
      line.stats.key_passes = Math.floor(random() * 3);
      line.stats.tackles = Math.floor(random() * 5);
      line.stats.saves = player.position === "GK" ? Math.floor(random() * 5) : 0;
      line.stats.clean_sheet = (player.clubId === input.homeClubId ? awayScore : homeScore) === 0;
      line.stats.yellow_cards = random() < 0.08 ? 1 : 0;
      line.stats.red_cards = random() < 0.01 ? 1 : 0;
    }
  } else if (input.sport === "rugby") {
    const score = (players: SimulationPlayer[], clubId: string) => {
      let total = 0;
      const tries = Math.floor(random() * 5);
      for (let i = 0; i < tries; i += 1) {
        const scorer = pick(players, random);
        const line = addLine(scorer);
        line.stats.tries = (line.stats.tries ?? 0) + 1;
        const converted = random() < 0.78;
        if (converted) line.stats.conversions = (line.stats.conversions ?? 0) + 1;
        total += 5 + (converted ? 2 : 0);
        event(1 + Math.floor(random() * 80), "try", clubId, scorer.id, { converted });
      }
      const penalties = Math.floor(random() * 4);
      total += penalties * 3;
      if (penalties) {
        const kicker = pick(players, random);
        addLine(kicker).stats.penalties = penalties;
        event(1 + Math.floor(random() * 80), "penalty", clubId, kicker.id, { count: penalties });
      }
      return total;
    };
    homeScore = score(home, input.homeClubId);
    awayScore = score(away, input.awayClubId);
    for (const player of input.players) {
      const line = addLine(player);
      line.stats.tackles = Math.floor(random() * 14 * ratingFactor(player));
      line.stats.metres = Math.floor(random() * 90 * ratingFactor(player));
      line.stats.turnovers = Math.floor(random() * 3);
      line.stats.yellow_cards = random() < 0.035 ? 1 : 0;
      line.stats.red_cards = random() < 0.004 ? 1 : 0;
    }
  } else {
    const score = (players: SimulationPlayer[], clubId: string) => {
      let total = 0;
      for (const player of players) {
        const factor = ratingFactor(player);
        const points = Math.max(0, Math.round((8 + random() * 18) * factor));
        const rebounds = Math.floor(random() * 12 * factor);
        const assists = Math.floor(random() * 9 * factor);
        const steals = random() < 0.45 ? 1 : 0;
        const blocks = random() < 0.35 ? 1 : 0;
        const turnovers = Math.floor(random() * 4);
        const threes = Math.floor(random() * 4);
        const line = addLine(player);
        line.stats = { points, rebounds, assists, steals, blocks, turnovers, three_pointers: threes };
        total += points;
      }
      event(1 + Math.floor(random() * 48), "quarter_final", clubId, null, { team_points: total });
      return total;
    };
    homeScore = score(home, input.homeClubId);
    awayScore = score(away, input.awayClubId);
  }

  for (const player of input.players) {
    const line = addLine(player);
    line.fantasyPoints = Math.round(pointsFor(input.sport, line.stats, player.position) * 100) / 100;
  }

  return {
    simulationVersion: VERSION + ":" + SCORING_VERSION,
    homeScore,
    awayScore,
    events: events.sort((a, b) => a.minute - b.minute).map((e, i) => ({ ...e, sequence: i + 1 })),
    playerLines: [...lines.values()].sort((a, b) => b.fantasyPoints - a.fantasyPoints),
  };
}
