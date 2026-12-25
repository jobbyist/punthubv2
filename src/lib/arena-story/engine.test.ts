import { describe, expect, it } from "vitest";

import {
  callTonight,
  fill,
  findScene,
  matches,
  playMatch,
  swing,
  trustNow,
  TUNING,
  type Choices,
} from "./engine";
import { checkPack, type StoryPack } from "./pack";
import { SAMPLE_PACK } from "./sample-pack";

const match = findScene(SAMPLE_PACK, "match")![1];
const run = (seed = 1) => ({ pack: SAMPLE_PACK, save: null, seed, steps: {} });
const base: Choices = { out: "p6", captain: "p2" };
const all = (id: string): Choices => ({
  ...base,
  ...Object.fromEntries(match.moments.map((m) => [m.id, id])),
});

/** Share of matches won over many seeds, with a way of picking calls. */
function winRate(pick: (n: number) => string, n = 4000) {
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const choices: Choices = { ...base };
    match.moments.forEach((m, k) => (choices[m.id] = pick(i * 7 + k)));
    const s = playMatch(run(i * 7919 + 13), match, choices);
    expect(s.now).toBeNull();
    expect(s.us).not.toBe(s.them);
    if (s.us > s.them) wins++;
  }
  return wins / n;
}
const random = (n: number) => (swing(99, `r${n}`) + 1) / 2;

describe("Story Mode match", () => {
  it("rewards reading the clue: right calls always win, wrong calls never do", () => {
    expect(winRate(() => "a")).toBe(1);
    expect(winRate(() => "c")).toBe(0);
  });
  it("stays winnable and losable for everyone in between", () => {
    const guess = winRate((n) => "abc"[Math.min(2, Math.floor(random(n) * 3))]!);
    expect(guess).toBeGreaterThan(0.38);
    expect(guess).toBeLessThan(0.54);
    const good = winRate((n) => (random(n) < 0.7 ? "a" : random(n) < 0.85 ? "b" : "c"));
    expect(good).toBeGreaterThan(0.75);
    expect(good).toBeLessThan(0.95);
  });
  it("keeps the swing smaller than a good reading of the clue", () => {
    expect(TUNING.swing * 2).toBeLessThan(TUNING.fit);
  });
  it("gives the same match for the same run and choices", () => {
    expect(playMatch(run(5), match, all("b"))).toEqual(playMatch(run(5), match, all("b")));
  });
  it("stops at the first moment without a call", () => {
    const s = playMatch(run(), match, { ...base, m1: "a", m2: "a" });
    expect(s.now?.id).toBe("m3");
    expect(s.played).toHaveLength(2);
  });
  it("plays the last call only when the score is level", () => {
    expect(playMatch(run(), match, all("a")).played).toHaveLength(5);
    const level = [...Array(200).keys()]
      .map((seed) => playMatch(run(seed), match, all("b")))
      .filter((s) => s.played.length === 6);
    expect(level.length).toBeGreaterThan(0);
    for (const s of level) expect(s.played[4]!.us).toBe(s.played[4]!.them);
  });
  it("lets trust decide a call that hands the moment to a player", () => {
    const good = (trust: number) =>
      [...Array(300).keys()].filter(
        (seed) =>
          playMatch({ ...run(seed), save: { facts: {}, trust: { p2: trust } } }, match, all("a"))
            .played[0]!.good,
      ).length;
    expect(good(0)).toBeLessThan(300);
    expect(good(4)).toBe(300);
  });
  it("sends somebody else when the player sits out", () => {
    expect(callTonight(match.moments[0]!.calls[0]!, { out: "p2" })).toMatchObject({
      id: "a",
      name: "Somebody else",
    });
  });
});

describe("Story Mode choices", () => {
  it("adds answers to trust and keeps it between 0 and 4", () => {
    expect(trustNow(run(), { answer: "warm" })["p2"]!).toBe(4);
    expect(trustNow(run(), { answer: "cold" })["p2"]!).toBe(1);
    expect(
      trustNow({ ...run(), save: { facts: {}, trust: { p2: 0 } } }, { answer: "cold" })["p2"],
    ).toBe(0);
  });
  it("shows a line only when its conditions match", () => {
    expect(matches(undefined, {})).toBe(true);
    expect(matches({ answer: ["warm"] }, { answer: "warm" })).toBe(true);
    expect(matches({ answer: ["warm"] }, {})).toBe(false);
    expect(matches({ out: ["!p2"] }, { out: "p3" })).toBe(true);
    expect(matches({ out: ["!p2"] }, { out: "p2" })).toBe(false);
    expect(matches({ "@result": ["win"] }, {}, "loss")).toBe(false);
  });
  it("fills in the names", () => {
    expect(fill("{captain} leads, {out} waits.", SAMPLE_PACK, base)).toBe(
      "Player 2 leads, Player 6 waits.",
    );
  });
});

describe("Episode checker", () => {
  const change = (fn: (p: StoryPack) => void) => {
    const p = structuredClone(SAMPLE_PACK);
    fn(p);
    return checkPack(p);
  };
  it("passes a complete episode", () => expect(checkPack(SAMPLE_PACK)).toEqual([]));
  it("finds dead ends, missing files and voices in the free version", () => {
    expect(change((p) => ((p.scenes["open"] as { next: string }).next = "nowhere"))[0]).toContain(
      "nowhere",
    );
    expect(change((p) => delete p.media["voice"])[0]).toContain("voice");
    expect(change((p) => delete p.media["voice"]!.full)[0]).toContain("full version");
    expect(change((p) => (p.media["face"]!.full = true)).length).toBeGreaterThan(0);
  });
  it("wants one right, one fair and one wrong call, and a stand-in for every named player", () => {
    const calls = (p: StoryPack) => (p.scenes["match"] as typeof match).moments[0]!.calls;
    expect(change((p) => (calls(p)[2]!.fit = 2))[0]).toContain("one right");
    expect(change((p) => delete calls(p)[0]!.alt)[0]).toContain("sits out");
  });
});
