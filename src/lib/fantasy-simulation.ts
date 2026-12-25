import {
  SCORING,
  type ArenaEventType,
  type ArenaPosition,
  type SoccerPosition,
} from "@/lib/fantasy-rules";

/**
 * The Arena match engine for football. A match is decided by its seed, the two line-ups and this version, so any
 * result can be played again and comes out the same. Bump ENGINE_VERSION whenever the numbers below change.
 * Rugby and basketball have their own engines beside this one; fantasy-match.ts picks the right one.
 */
export const ENGINE_VERSION = "puntr-sim-1.0";

export interface SimPlayer {
  slug: string;
  club: string;
  position: ArenaPosition;
  rating: number;
}

/** Short keys because a whole match is stored as one JSON value. m minute, t type, c club, p player, v points. */
export interface SimEvent {
  m: number;
  t: ArenaEventType;
  c: string;
  p: string;
  v: number;
}

export interface SimResult {
  engine: string;
  home: number;
  away: number;
  events: SimEvent[];
}

export function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    state ^= seed.charCodeAt(i);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GOAL_SHARE: Record<SoccerPosition, number> = { GK: 0, DEF: 1.2, MID: 3, FWD: 5 };
const ASSIST_SHARE: Record<SoccerPosition, number> = { GK: 0.2, DEF: 1.6, MID: 4, FWD: 2.6 };

export function simulateMatch(input: {
  seed: string;
  home: string;
  away: string;
  players: SimPlayer[];
}): SimResult {
  // Sorted, so the order the database returns players in can never change a result.
  const players = [...input.players].sort((a, b) => (a.slug < b.slug ? -1 : 1));
  if (new Set(players.map((p) => p.slug)).size !== players.length)
    throw new Error("A player can only appear once in a match.");
  const side = (club: string) => players.filter((p) => p.club === club);
  const home = side(input.home);
  const away = side(input.away);
  if (!home.length || !away.length) throw new Error("Both clubs need players.");

  const random = seededRandom(`${input.seed}:${ENGINE_VERSION}`);
  const between = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  const poisson = (mean: number) => {
    const limit = Math.exp(-mean);
    let n = 0;
    for (let product = random(); product > limit && n < 9; product *= random()) n += 1;
    return n;
  };
  const events: SimEvent[] = [];
  const add = (m: number, t: ArenaEventType, p: SimPlayer, v: number) =>
    events.push({ m, t, c: p.club, p: p.slug, v });

  /** The minute each player leaves the pitch; 91 means they finished. */
  const leaves = new Map<string, number>();
  for (const p of [...home, ...away]) {
    add(0, "start", p, SCORING.start);
    let off = 91;
    if (p.position !== "GK" && random() < 0.16) off = between(40, 80);
    if (random() < 0.012) {
      off = Math.min(off, between(20, 88));
      add(off, "red", p, SCORING.red);
    } else {
      if (random() < 0.1) add(between(8, Math.min(88, off)), "yellow", p, SCORING.yellow);
      if (off < 91) add(off, "off", p, 0);
    }
    leaves.set(p.slug, off);
    if (off >= 60) add(60, "sixty", p, SCORING.sixty);
  }

  const choose = (pool: SimPlayer[], share: Record<SoccerPosition, number>, minute: number) => {
    const weights = pool.map((p) =>
      leaves.get(p.slug)! > minute ? share[p.position as SoccerPosition] * (p.rating / 72) ** 4 : 0,
    );
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0) return null;
    let roll = random() * total;
    for (let i = 0; i < pool.length; i += 1) {
      roll -= weights[i]!;
      if (roll < 0) return pool[i]!;
    }
    return pool[pool.length - 1]!;
  };

  const strength = (squad: SimPlayer[]) =>
    squad.reduce((sum, p) => sum + p.rating, 0) / squad.length;
  const edge = (strength(home) - strength(away)) / 9;
  const attack = (squad: SimPlayer[], other: SimPlayer[], mean: number) => {
    let scored = 0;
    for (let i = poisson(Math.max(0.35, Math.min(3.4, mean))); i > 0; i -= 1) {
      const minute = between(2, 90);
      if (random() < 0.035) {
        const own = choose(other, { GK: 0.2, DEF: 4, MID: 1, FWD: 0.3 }, minute);
        if (own) {
          add(minute, "own_goal", own, SCORING.own_goal);
          scored += 1;
          continue;
        }
      }
      const scorer = choose(squad, GOAL_SHARE, minute);
      if (!scorer) continue;
      add(minute, "goal", scorer, SCORING.goal[scorer.position as SoccerPosition]);
      scored += 1;
      if (random() < 0.76) {
        const helper = choose(
          squad.filter((p) => p.slug !== scorer.slug),
          ASSIST_SHARE,
          minute,
        );
        if (helper) add(minute, "assist", helper, SCORING.assist);
      }
    }
    for (const keeper of other.filter((p) => p.position === "GK")) {
      const saves = poisson(2.4 + mean + (keeper.rating - 72) / 12);
      const minutes = Array.from({ length: saves }, () => between(3, 90)).sort((a, b) => a - b);
      minutes.forEach((minute, i) => {
        if (i % 3 === 2 && leaves.get(keeper.slug)! > minute)
          add(minute, "saves", keeper, SCORING.saves);
      });
    }
    return scored;
  };
  const homeGoals = attack(home, away, 1.6 + edge + 0.15);
  const awayGoals = attack(away, home, 1.6 - edge);

  for (const [squad, conceded] of [
    [home, awayGoals],
    [away, homeGoals],
  ] as const) {
    if (conceded > 0) continue;
    for (const p of squad) {
      const clean = SCORING.clean_sheet[p.position as SoccerPosition];
      if (leaves.get(p.slug)! >= 60 && clean > 0) add(90, "clean_sheet", p, clean);
    }
  }

  return {
    engine: ENGINE_VERSION,
    home: homeGoals,
    away: awayGoals,
    // A stable sort: a goal stays ahead of its assist.
    events: events.sort((a, b) => a.m - b.m),
  };
}
