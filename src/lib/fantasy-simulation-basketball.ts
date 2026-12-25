import {
  eventPoints,
  MATCH_LENGTH,
  type BasketballEvent,
  type BasketballPosition,
} from "@/lib/fantasy-rules";
import type { SimPlayer, SimResult } from "@/lib/fantasy-simulation";
import { openMatch, quality, type MatchInput } from "@/lib/fantasy-simulation-kit";

/** Bump whenever a number below changes. */
export const BASKETBALL_ENGINE_VERSION = "puntr-basketball-1.0";

const LENGTH = MATCH_LENGTH.basketball;
type Share = Record<BasketballPosition, number>;
const SHOOTS: Share = { GD: 1.15, FW: 1, CT: 0.85 };
const FROM_THREE: Share = { GD: 0.44, FW: 0.34, CT: 0.1 };
const PASSES: Share = { GD: 3, FW: 1.3, CT: 0.8 };
const REBOUNDS: Share = { GD: 1.2, FW: 2.6, CT: 4 };
const STEALS: Share = { GD: 2, FW: 1.4, CT: 0.7 };
const BLOCKS: Share = { GD: 0.3, FW: 1.2, CT: 3.2 };

/** Plays one basketball match, ball by ball, over four quarters of ten minutes. It never ends level. */
export function simulateBasketball(input: MatchInput): SimResult {
  const { home, away, random, between, add, draw, edge, finish } = openMatch(
    input,
    BASKETBALL_ENGINE_VERSION,
  );
  const pick = (squad: SimPlayer[], share: Share, power: number, not?: SimPlayer) =>
    draw(squad, (p) =>
      p === not ? 0 : share[p.position as BasketballPosition] * quality(p, power),
    )!;
  const point = (m: number, t: BasketballEvent, p: SimPlayer) =>
    add(m, t, p, eventPoints(t, p.position, "basketball"));

  const score = [0, 0];
  const basket = (side: 0 | 1, m: number, shooter: SimPlayer, three: boolean) => {
    point(m, three ? "three" : "two", shooter);
    score[side]! += three ? 3 : 2;
  };
  /** One side's turn with the ball. */
  const attack = (side: 0 | 1, m: number, lead: number) => {
    const squad = side === 0 ? home : away;
    const other = side === 0 ? away : home;
    if (random() < 0.13) {
      point(m, "lost", pick(squad, PASSES, 0));
      if (random() < 0.55) point(m, "steal", pick(other, STEALS, 3));
      return;
    }
    const shooter = pick(squad, SHOOTS, 4.5);
    if (random() < 0.11) {
      for (let shot = 0; shot < 2; shot += 1)
        if (random() < 0.74) {
          point(m, "free_throw", shooter);
          score[side]! += 1;
        }
      return;
    }
    const three = random() < FROM_THREE[shooter.position as BasketballPosition];
    const chance = (three ? 0.34 : 0.5) * quality(shooter, 0.6) + lead / 260;
    if (random() < chance) {
      basket(side, m, shooter, three);
      if (random() < 0.58) point(m, "assist", pick(squad, PASSES, 3, shooter));
      return;
    }
    if (!three && random() < 0.13) point(m, "block", pick(other, BLOCKS, 3));
    // Three in four misses go to the side defending the basket.
    const keeps = random() < 0.25;
    point(m, "rebound", pick(keeps ? squad : other, REBOUNDS, 2.5));
    if (keeps && random() < 0.4) basket(side, m, pick(squad, REBOUNDS, 2), false);
  };

  const turns = between(74, 82);
  for (let turn = 0; turn < turns; turn += 1) {
    const start = (turn * LENGTH) / turns;
    const step = LENGTH / turns / 2;
    const clock = (from: number) => Math.min(LENGTH, Math.floor(from + random() * step) + 1);
    // The sides take turns starting, so neither always has the last ball.
    const first: 0 | 1 = turn % 2 === 0 ? 0 : 1;
    const second: 0 | 1 = first === 0 ? 1 : 0;
    attack(first, clock(start), first === 0 ? edge + 1 : -edge);
    attack(second, clock(start + step), second === 0 ? edge + 1 : -edge);
  }
  // Level at the end: somebody hits the last shot.
  if (score[0] === score[1]) {
    const side: 0 | 1 = random() < 0.5 + edge / 60 ? 0 : 1;
    const squad = side === 0 ? home : away;
    basket(side, LENGTH, pick(squad, SHOOTS, 4.5), false);
  }
  return {
    engine: BASKETBALL_ENGINE_VERSION,
    home: score[0]!,
    away: score[1]!,
    events: finish(),
  };
}
