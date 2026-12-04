import { describe, expect, it } from "vitest";

import {
  containsPuntAiPrivateContext,
  hasActivePlayRestriction,
  puntAiAccess,
  showsPuntAiHarmSigns,
  isPuntAiOddsQuestion,
  needsPuntAiLiveWeb,
  normalizePuntAiQuestion,
  scrubPuntAiMessage,
} from "./punt-ai.logic";

describe("PUNT AI request safety", () => {
  it("normalizes cache keys without changing the user's meaning", () => {
    expect(normalizePuntAiQuestion("  Premier   League TABLE? ")).toBe("premier league table?");
  });

  it("routes time-sensitive questions to live web but not bookmaker odds", () => {
    expect(needsPuntAiLiveWeb("Any latest injury news for Sundowns?")).toBe(true);
    expect(needsPuntAiLiveWeb("What is ROI?")).toBe(false);
    expect(needsPuntAiLiveWeb("What is the current Premier League table?")).toBe(false);
    expect(needsPuntAiLiveWeb("What are the current bookmaker odds?")).toBe(false);
    expect(isPuntAiOddsQuestion("What are the current bookmaker odds?")).toBe(true);
  });

  it("keeps private account questions out of live web", () => {
    expect(containsPuntAiPrivateContext("What is my account balance?")).toBe(true);
    expect(containsPuntAiPrivateContext("Show me my picks and slips")).toBe(true);
  });

  it("redacts personal contact details and links before external calls", () => {
    expect(
      scrubPuntAiMessage(
        "Email me at test@example.com or call 082 123 4567 @michael https://example.com",
      ),
    ).toBe(
      "Email me at [redacted email] or call [redacted phone] [redacted handle] [link omitted]",
    );
    expect(scrubPuntAiMessage("I am Michael, age 17")).toBe("[redacted name], [redacted age]");
    expect(scrubPuntAiMessage("I am interested in the Premier League")).toBe(
      "I am interested in the Premier League",
    );
  });
});

describe("PUNT AI v1 access and safety", () => {
  it("gives no free answers and asks before charging", () => {
    expect(puntAiAccess({ pro: true, balance: 0, confirmed: false })).toEqual({
      ok: true,
      charge: 0,
    });
    expect(puntAiAccess({ pro: false, balance: 1, confirmed: true })).toEqual({
      ok: false,
      code: "upgrade_required",
    });
    expect(puntAiAccess({ pro: false, balance: 30, confirmed: false })).toEqual({
      ok: false,
      code: "confirm_required",
    });
    expect(puntAiAccess({ pro: false, balance: 30, confirmed: true })).toEqual({
      ok: true,
      charge: 2,
    });
  });

  it("spots signs of gambling harm in English and Afrikaans", () => {
    expect(showsPuntAiHarmSigns("I'm chasing my losses")).toBe(true);
    expect(showsPuntAiHarmSigns("Ek kan nie ophou wed nie")).toBe(true);
    expect(showsPuntAiHarmSigns("Did Chiefs lose at home?")).toBe(false);
  });

  it("closes during a break or self-exclusion", () => {
    const now = new Date("2026-12-04T12:00:00Z");
    expect(hasActivePlayRestriction([{ kind: "self_exclusion", ends_at: null }], now)).toBe(true);
    expect(
      hasActivePlayRestriction([{ kind: "take_a_break", ends_at: "2026-12-01T00:00:00Z" }], now),
    ).toBe(false);
  });
});
