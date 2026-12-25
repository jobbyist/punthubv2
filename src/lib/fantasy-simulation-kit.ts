import type { ArenaEventType } from "@/lib/fantasy-rules";
import { seededRandom, type SimEvent, type SimPlayer } from "@/lib/fantasy-simulation";

export interface MatchInput {
  seed: string;
  home: string;
  away: string;
  players: SimPlayer[];
}

/** What the rugby and basketball engines share: line-ups in a fixed order, seeded chance and the event list. */
export function openMatch(input: MatchInput, engine: string) {
  // Sorted, so the order the database returns players in can never change a result.
  const players = [...input.players].sort((a, b) => (a.slug < b.slug ? -1 : 1));
  if (new Set(players.map((p) => p.slug)).size !== players.length)
    throw new Error("A player can only appear once in a match.");
  const home = players.filter((p) => p.club === input.home);
  const away = players.filter((p) => p.club === input.away);
  if (!home.length || !away.length) throw new Error("Both clubs need players.");

  const random = seededRandom(`${input.seed}:${engine}`);
  const events: SimEvent[] = [];
  const strength = (squad: SimPlayer[]) =>
    squad.reduce((sum, p) => sum + p.rating, 0) / squad.length;
  return {
    home,
    away,
    random,
    between: (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1)),
    poisson: (mean: number) => {
      const limit = Math.exp(-mean);
      let n = 0;
      for (let product = random(); product > limit && n < 40; product *= random()) n += 1;
      return n;
    },
    add: (m: number, t: ArenaEventType, p: SimPlayer, v: number) =>
      events.push({ m, t, c: p.club, p: p.slug, v }),
    /** Draws one player by weight, or null when nobody can be drawn. */
    draw: (pool: SimPlayer[], weight: (p: SimPlayer) => number): SimPlayer | null => {
      const weights = pool.map(weight);
      const total = weights.reduce((a, b) => a + b, 0);
      if (total <= 0) return null;
      let roll = random() * total;
      for (let i = 0; i < pool.length; i += 1) {
        roll -= weights[i]!;
        if (roll < 0) return pool[i]!;
      }
      return pool[pool.length - 1]!;
    },
    /** How much better the home side is, in rating points. */
    edge: strength(home) - strength(away),
    /** A stable sort: a try stays ahead of its assist and its conversion. */
    finish: () => events.sort((a, b) => a.m - b.m),
  };
}

/** A player of 74 is average; better players do more. */
export const quality = (p: SimPlayer, power: number) => (p.rating / 74) ** power;
