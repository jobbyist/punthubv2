import { describe, expect, it } from "vitest";

import {
  BUILDER,
  builderReleased,
  readAnalysis,
  readLegs,
  slipKey,
  builderPromptKey,
} from "./builder";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const leg = (n: number) => ({ fixtureId: id(n), market: "1X2" as const, selection: "home" });
const reply = (note: string) =>
  JSON.stringify({
    summary: "Two home picks.",
    correlation: "The matches are unrelated.",
    risks: ["Line-ups are not out."],
    legs: [{ number: 1, confidence: "Medium", note }],
  });

describe("betslip builder", () => {
  it("allows one pick per match, up to the leg limit", () => {
    expect(readLegs([leg(1), leg(2)])).toHaveLength(2);
    expect(readLegs([leg(1), leg(1)])).toBeNull();
    expect(readLegs(Array.from({ length: BUILDER.maxLegs + 1 }, (_, i) => leg(i)))).toBeNull();
    expect(readLegs([{ ...leg(1), selection: "over" }])).toBeNull();
  });
  it("keys a slip regardless of order", () => {
    expect(slipKey([leg(1), leg(2)])).toBe(slipKey([leg(2), leg(1)]));
  });
  it("accepts only a complete reply without profit or certainty wording", () => {
    expect(readAnalysis(reply("Good recent form."), [leg(1)])?.legs[0]?.confidence).toBe("medium");
    expect(readAnalysis(reply("A guaranteed home win."), [leg(1)])).toBeNull();
    expect(readAnalysis(reply("Good form."), [leg(1), leg(2)])).toBeNull();
    expect(readAnalysis("not json", [leg(1)])).toBeNull();
  });
  it("opens on 7 December SAST", () => {
    expect(builderReleased(Date.parse("2026-12-06T21:59:00Z"))).toBe(false);
    expect(builderReleased(Date.parse("2026-12-06T22:00:00Z"))).toBe(true);
  });
});

describe("builderPromptKey", () => {
  it("follows the member's plan and balance", () => {
    expect(builderPromptKey("match", { pro: true, balance: 0 })).toBe("pro");
    expect(builderPromptKey("match", { pro: false, balance: 4 })).toBe("credits");
    expect(builderPromptKey("match", { pro: false, balance: 3 })).toBe("general");
    expect(builderPromptKey("discover", null)).toBe("general");
  });
});
