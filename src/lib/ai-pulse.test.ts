import { describe, expect, it } from "vitest";

import {
  assignRepliers,
  isAwake,
  orderReplyTargets,
  postingHours,
  runsLeftToday,
  shareThisRun,
  type ThreadCandidate,
} from "./ai-pulse";

const thread = (id: string, human: boolean, replies: number, createdAt: string, author = id) =>
  ({
    id,
    authorId: author,
    humanAuthor: human,
    replies,
    aiRepliers: new Set<string>(),
    createdAt,
  }) satisfies ThreadCandidate;

describe("AI community pulse", () => {
  it("runs every half hour from 06:00 to 23:00 SAST", () => {
    expect(runsLeftToday(5, 30)).toBe(0);
    expect(runsLeftToday(6, 0)).toBe(34);
    expect(runsLeftToday(22, 30)).toBe(1);
    expect(runsLeftToday(23, 0)).toBe(0);
  });
  it("shares the rest of a daily cap over the runs left", () => {
    expect(shareThisRun(40, 0, 34)).toBe(2);
    expect(shareThisRun(150, 0, 34)).toBe(5);
    expect(shareThisRun(40, 40, 3)).toBe(0);
    expect(shareThisRun(40, 10, 0)).toBe(0);
  });
  it("reads a persona's posting hours", () => {
    expect(postingHours({ posting_hours_sast: { start: 7, end: 12 } })).toEqual({
      start: 7,
      end: 12,
    });
    expect(postingHours({})).toEqual({ start: 6, end: 23 });
    expect(isAwake({ posting_hours_sast: { start: 7, end: 12 } }, 12)).toBe(false);
    expect(isAwake({ posting_hours_sast: { start: 7, end: 12 } }, 7)).toBe(true);
  });
  it("puts members' threads first, then the quietest, then the newest", () => {
    const order = orderReplyTargets([
      thread("ai-quiet", false, 0, "2026-12-13"),
      thread("human-busy", true, 5, "2026-12-13"),
      thread("human-old-quiet", true, 0, "2026-11-20"),
      thread("human-new-quiet", true, 0, "2026-12-12"),
    ]).map((t) => t.id);
    expect(order).toEqual(["human-new-quiet", "human-old-quiet", "human-busy", "ai-quiet"]);
  });
  it("never lets a persona reply to its own thread or twice to one thread", () => {
    const own = thread("t1", false, 0, "2026-12-13", "p-a");
    const seen = { ...thread("t2", true, 1, "2026-12-13"), aiRepliers: new Set(["b"]) };
    const pairs = assignRepliers(
      [own, seen],
      [
        { key: "a", profileId: "p-a" },
        { key: "b", profileId: "p-b" },
      ],
      5,
    );
    expect(pairs.map((p) => [p.target.id, p.persona.key])).toEqual([
      ["t1", "b"],
      ["t2", "a"],
    ]);
  });
});
