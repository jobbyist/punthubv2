import { describe, expect, it } from "vitest";

import { extractionRequest } from "./extract";

describe("extraction prompt for structured feeds", () => {
  it("treats every line of an ESPN scoreboard feed as part of the named competition", () => {
    const r = extractionRequest({
      competition: "Bafana Bafana friendlies",
      from: "2026-12-01",
      to: "2026-12-12",
      today: "2026-12-12",
      sources: [],
    });
    expect(r.system).toContain("# ESPN scoreboard");
    expect(r.system).toContain("every line of it belongs to the named competition");
  });
});

import { quoteScoreContradicts } from "./extract";

describe("quoteScoreContradicts", () => {
  it("flags a reported score the quote does not print", () => {
    expect(
      quoteScoreContradicts("Banyana Banyana® Ecuador Banyana Banyana® 1 – 0 FT Ecuador", 1, 1),
    ).toBe(true);
  });
  it("accepts the printed score, dates, times and quotes with no score pattern", () => {
    expect(quoteScoreContradicts("Banyana Banyana® 1 – 0 FT Ecuador", 1, 0)).toBe(false);
    expect(
      quoteScoreContradicts(
        "2026-12-01 19:00 UTC | Banyana Banyana 1-0 Ecuador | Full time (FT)",
        1,
        0,
      ),
    ).toBe(false);
    expect(quoteScoreContradicts("2026-12-01 19:00 UTC | Banyana Banyana 1-0 Ecuador", 2, 1)).toBe(
      true,
    );
    expect(quoteScoreContradicts("won 1 to 0 on 2026-12-01 at 19:00", 1, 0)).toBe(false);
  });
});

import { normalise } from "@/lib/content/validate";

describe("quoteScoreContradicts on normalised quotes", () => {
  it("still catches the en-dash case after normalise() turns dashes into hyphens", () => {
    const q = normalise("Banyana Banyana® Ecuador Banyana Banyana® 1 – 0 FT Ecuador");
    expect(q).toContain("1 - 0");
    expect(quoteScoreContradicts(q, 1, 1)).toBe(true);
    expect(quoteScoreContradicts(q, 1, 0)).toBe(false);
  });
});
