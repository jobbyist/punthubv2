import type { CreditPlan } from "./credit-access";
import { describe, expect, it } from "vitest";

import {
  containsPuntAiPrivateContext,
  hasActivePlayRestriction,
  puntAiAccess,
  showsPuntAiHarmSigns,
  isPuntAiOddsQuestion,
  normalizePuntAiQuestion,
  scrubPuntAiMessage,
} from "./punt-ai.logic";

describe("PUNT AI request safety", () => {
  it("normalizes cache keys without changing the user's meaning", () => {
    expect(normalizePuntAiQuestion("  Premier   League TABLE? ")).toBe("premier league table?");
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
  it("uses the allowance at once, confirms credits first and says why when neither is left", () => {
    const access = (plan: CreditPlan, pro: boolean, confirmed = false) =>
      puntAiAccess({ plan, pro, confirmed });
    expect(access("pro", true)).toEqual({ ok: true });
    expect(access("admin", false)).toEqual({ ok: true });
    // Pro with the month's credits gone but credits bought: asked before those are used.
    expect(access("credits", true)).toEqual({ ok: false, code: "confirm_required" });
    expect(access("credits", false, true)).toEqual({ ok: true });
    expect(access("none", false, true)).toEqual({ ok: false, code: "upgrade_required" });
    expect(access("none", true, true)).toEqual({ ok: false, code: "fair_use_reached" });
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
