import { describe, expect, it } from "vitest";

import {
  choosePuntAiActions,
  kickoffCalendar,
  proWouldCostLess,
  sponsorFollows,
} from "@/lib/punt-ai-actions";

const now = new Date("2026-12-05T08:00:00Z");
const base = { quiet: false, plan: "pro" as const, balance: 0, proCheaper: false, now };
const match = { kickoffAt: "2026-12-06T15:00:00Z", picked: false, followingHome: false };

describe("PUNT AI actions", () => {
  it("shows nothing when the member needs quiet", () => {
    expect(choosePuntAiActions({ ...base, quiet: true, match })).toEqual([]);
  });

  it("leads with the pick, and never shows more than two", () => {
    expect(choosePuntAiActions({ ...base, match })).toEqual(["makePick", "followTeam"]);
    expect(choosePuntAiActions({ ...base, match: { ...match, picked: true } })[0]).toBe(
      "openMatch",
    );
  });

  it("offers a top-up only to a low credits balance", () => {
    expect(choosePuntAiActions({ ...base, plan: "credits", balance: 2, match })[1]).toBe("topUp");
    expect(choosePuntAiActions({ ...base, balance: 0, match: null })).toEqual(["share"]);
  });

  it("suggests Pro only when it would have cost less", () => {
    expect(proWouldCostLess(60)).toBe(false);
    expect(proWouldCostLess(120)).toBe(true);
  });

  it("places at most two sponsored cards", () => {
    expect([1, 2, 3, 4, 8, 9, 13].filter(sponsorFollows)).toEqual([3, 8]);
  });

  it("writes a calendar entry with no member details", () => {
    const ics = kickoffCalendar({ id: "x", home: "A, B", away: "C", kickoffAt: match.kickoffAt });
    expect(ics).toContain("DTSTART:20261206T150000Z");
    expect(ics).toContain("SUMMARY:A\\, B vs C");
  });
});
