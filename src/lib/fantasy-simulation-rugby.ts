import {
  MATCH_LENGTH,
  RUGBY_SCORING,
  slotOf,
  type RugbyEvent,
  type RugbyPosition,
} from "@/lib/fantasy-rules";
import type { SimPlayer, SimResult } from "@/lib/fantasy-simulation";
import { openMatch, quality, type MatchInput } from "@/lib/fantasy-simulation-kit";

/** Bump whenever a number below changes. */
export const RUGBY_ENGINE_VERSION = "puntr-rugby-1.0";

const LENGTH = MATCH_LENGTH.rugby;
type Share = Record<RugbyPosition, number>;
const TRY: Share = {
  PR: 1,
  HK: 1.8,
  LK: 1,
  FL: 1.8,
  N8: 2.2,
  SH: 1.6,
  FH: 1.2,
  CE: 3,
  WG: 5,
  FB: 3,
};
const SETS_UP: Share = {
  PR: 0.3,
  HK: 0.4,
  LK: 0.4,
  FL: 0.8,
  N8: 1,
  SH: 5,
  FH: 3.2,
  CE: 2.5,
  WG: 1.2,
  FB: 2,
};
/** How often each does it in a full match, for an average player. */
const TACKLES: Share = {
  PR: 8.5,
  HK: 8,
  LK: 10,
  FL: 9,
  N8: 7.5,
  SH: 4.5,
  FH: 5,
  CE: 7,
  WG: 3,
  FB: 3,
};
const METRES: Share = {
  PR: 2.2,
  HK: 2.4,
  LK: 2.6,
  FL: 2.8,
  N8: 4,
  SH: 2.5,
  FH: 3,
  CE: 4.5,
  WG: 5.5,
  FB: 6,
};
const WON_BACK: Share = {
  PR: 0.4,
  HK: 0.9,
  LK: 0.6,
  FL: 1.2,
  N8: 0.8,
  SH: 0.3,
  FH: 0.2,
  CE: 0.4,
  WG: 0.25,
  FB: 0.3,
};
/** Who kicks at goal, first choice first. */
const KICKERS: RugbyPosition[] = ["FH", "FB", "SH", "CE", "WG"];

/** Plays one rugby match: tries, kicks, tackles, metres, turnovers and cards over 80 minutes. */
export function simulateRugby(input: MatchInput): SimResult {
  const { home, away, random, between, poisson, add, draw, edge, finish } = openMatch(
    input,
    RUGBY_ENGINE_VERSION,
  );
  const at = (share: Share, p: SimPlayer) => share[p.position as RugbyPosition];
  const point = (m: number, t: Exclude<RugbyEvent, "off">, p: SimPlayer) =>
    add(m, t, p, RUGBY_SCORING[t]);

  /** When each player goes off for good, and the ten minutes a yellow card costs. */
  const leaves = new Map<string, number>();
  const sinBin = new Map<string, number>();
  for (const p of [...home, ...away]) {
    let off = LENGTH + 1;
    if (random() < (slotOf(p.position) === "forward" ? 0.3 : 0.12)) off = between(48, 72);
    if (random() < 0.006) {
      off = Math.min(off, between(15, 78));
      point(off, "red", p);
    } else {
      if (random() < 0.045) {
        const m = between(6, Math.min(off, LENGTH) - 1);
        sinBin.set(p.slug, m);
        point(m, "yellow", p);
      }
      if (off <= LENGTH) add(off, "off", p, 0);
    }
    leaves.set(p.slug, off);
  }
  const onField = (p: SimPlayer, m: number) => {
    const card = sinBin.get(p.slug);
    return leaves.get(p.slug)! > m && (card === undefined || m < card || m > card + 10);
  };
  const kicker = (squad: SimPlayer[], m: number) =>
    KICKERS.map((position) => squad.find((p) => p.position === position && onField(p, m))).find(
      Boolean,
    ) ?? null;

  const attack = (squad: SimPlayer[], lead: number) => {
    let scored = 0;
    for (let i = poisson(Math.max(0.6, Math.min(5.5, 2.6 + lead / 4))); i > 0; i -= 1) {
      const m = between(2, LENGTH);
      const scorer = draw(squad, (p) => (onField(p, m) ? at(TRY, p) * quality(p, 5) : 0));
      if (!scorer) continue;
      point(m, "try", scorer);
      scored += 5;
      if (random() < 0.75) {
        const helper = draw(squad, (p) =>
          p !== scorer && onField(p, m) ? at(SETS_UP, p) * quality(p, 3) : 0,
        );
        if (helper) point(m, "assist", helper);
      }
      const kick = kicker(squad, m);
      if (kick && random() < 0.7 * quality(kick, 1)) {
        point(m, "conversion", kick);
        scored += 2;
      }
    }
    for (let i = poisson(2.3 + lead / 14); i > 0; i -= 1) {
      const m = between(3, LENGTH);
      const kick = kicker(squad, m);
      if (!kick || random() > 0.78 * quality(kick, 1)) continue;
      point(m, "penalty", kick);
      scored += 3;
    }
    if (random() < 0.09) {
      const m = between(10, LENGTH);
      const kick = kicker(squad, m);
      if (kick) {
        point(m, "drop_goal", kick);
        scored += 3;
      }
    }
    for (const p of squad)
      for (const [type, share, power] of [
        ["tackle", TACKLES, 1],
        ["metres", METRES, 2.5],
        ["won_back", WON_BACK, 3],
      ] as const)
        for (let n = poisson(at(share, p) * quality(p, power)); n > 0; n -= 1) {
          const m = between(1, LENGTH);
          if (onField(p, m)) point(m, type, p);
        }
    return scored;
  };
  const homeScore = attack(home, edge + 1.2);
  const awayScore = attack(away, -edge);
  return { engine: RUGBY_ENGINE_VERSION, home: homeScore, away: awayScore, events: finish() };
}
