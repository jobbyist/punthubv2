import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  ATTACKS,
  byTurn,
  DEFENCES,
  faceoffRefresh,
  OUTCOMES,
  QUICK_LINES,
  scoreAfter,
  turnOf,
  type FaceoffMatch,
  type FaceoffMoment,
} from "./faceoff";
import { flattenStrings } from "./translations";

const root = join(import.meta.dirname, "..", "..");
const sql = readFileSync(
  join(root, "supabase/migrations/20261225222000_arena_story_and_faceoff.sql"),
  "utf8",
);
const match = (more: Partial<FaceoffMatch> = {}) =>
  ({ kind: "friend", speed: "slow", status: "active", mine: true, ...more }) as FaceoffMatch;

describe("Face-Off", () => {
  it("has no call that is always best: each wins once, half wins once and loses once", () => {
    for (const a of ATTACKS)
      expect(DEFENCES.map((d) => OUTCOMES[a][d]).sort()).toEqual(["goal", "half", "stopped"]);
    for (const d of DEFENCES)
      expect(ATTACKS.map((a) => OUTCOMES[a][d]).sort()).toEqual(["goal", "half", "stopped"]);
  });
  it("shows the same table the database plays by", () => {
    const body = sql.match(/function private\.faceoff_outcome[\s\S]*?\$\$([\s\S]*?)\$\$/)![1]!;
    const pairs = (outcome: string) =>
      ATTACKS.flatMap((a) => DEFENCES.filter((d) => OUTCOMES[a][d] === outcome).map((d) => [a, d]));
    for (const outcome of ["goal", "half"])
      for (const [a, d] of pairs(outcome)) expect(body).toContain(`'${a}>${d}' then '${outcome}'`);
  });
  it("knows the database's quick lines, with words for each in both languages", () => {
    const list = sql.match(/line text not null check \(line in \(([\s\S]*?)\)\)/)![1]!;
    expect([...list.matchAll(/'(\w+)'/g)].map((m) => m[1])).toEqual([...QUICK_LINES]);
    for (const locale of ["en-ZA", "af"]) {
      const words = flattenStrings(
        JSON.parse(readFileSync(join(root, "src/locales", locale, "fantasy-arena.json"), "utf8")),
      );
      const keys = [
        ...QUICK_LINES.map((l) => `faceoff.line.${l}`),
        ...[...ATTACKS, ...DEFENCES].flatMap((c) => [`faceoff.call.${c}`, `faceoff.tip.${c}`]),
        ...ATTACKS.flatMap((a) =>
          DEFENCES.flatMap((d) => [`faceoff.why.attack.${a}.${d}`, `faceoff.why.defend.${a}.${d}`]),
        ),
        ...["goal", "half", "stopped"].flatMap((o) => [
          `faceoff.outcome.attack.${o}`,
          `faceoff.outcome.defend.${o}`,
        ]),
        ...["answer", "sent", "call", "wait"].map((k) => `faceoff.turn.${k}`),
        ...["win", "defeat", "draw", "declined", "cancelled", "expired"].map(
          (k) => `faceoff.over.${k}`,
        ),
      ];
      expect(keys.filter((k) => !words[k])).toEqual([]);
    }
  });
  it("counts the score one moment at a time", () => {
    const m = (attacking: boolean, outcome: FaceoffMoment["outcome"]) =>
      ({ attacking, outcome }) as FaceoffMoment;
    const all = [m(true, "goal"), m(false, "goal"), m(true, "half"), m(false, "goal")];
    expect(scoreAfter(all, 1)).toEqual({ me: 1, them: 0 });
    expect(scoreAfter(all, 4)).toEqual({ me: 1, them: 2 });
  });
  it("puts what waits on the member first", () => {
    const rows = [
      match({ status: "finished" }),
      match({ my_call: "wide" }),
      match({ my_call: null }),
      match({ status: "pending", mine: false }),
    ];
    expect(rows.sort(byTurn).map(turnOf)).toEqual(["answer", "call", "wait", "over"]);
  });
  it("asks often in a live match and stops when nothing can change", () => {
    expect(faceoffRefresh(match({ speed: "live" }))).toBeLessThan(5_000);
    expect(faceoffRefresh(match({ kind: "practice" }))).toBeNull();
    expect(faceoffRefresh(match({ status: "finished", can_talk: false }))).toBeNull();
  });
});
