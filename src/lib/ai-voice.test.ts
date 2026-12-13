import { describe, expect, it } from "vitest";

import {
  AI_BANNED_PHRASES,
  AI_VOICE_GUIDE,
  aiFixtureLabel,
  aiTextAllowed,
  cleanAiText,
  scrubForAi,
} from "./ai-voice";

describe("AI voice guide", () => {
  it("names the owner's banned words and the human-claim rule", () => {
    for (const word of ["sure", "guaranteed", "value bet", "earn more"]) {
      expect(AI_BANNED_PHRASES).toContain(word);
      expect(AI_VOICE_GUIDE.toLowerCase()).toContain(word);
    }
    expect(AI_VOICE_GUIDE).toMatch(/never claim to be human/i);
    expect(AI_VOICE_GUIDE).toMatch(/bookmaker/i);
  });

  it("does not itself use local slang as a caricature (at most once per message)", () => {
    expect(AI_VOICE_GUIDE).toMatch(/at most once/i);
  });
});

describe("aiTextAllowed", () => {
  it("accepts ordinary member-style football talk", () => {
    expect(
      aiTextAllowed("Ja, Sundowns look sharp in midfield. Pirates need a quicker start."),
    ).toBe(true);
    expect(
      aiTextAllowed("Eish, that back four is leaking goals. Under 2.5 feels right to me."),
    ).toBe(true);
  });

  it.each([
    "This is a sure thing",
    "Pretty sure Chiefs win",
    "Guaranteed three points",
    "Massive value bet here",
    "Join and earn more",
    "Put a bigger stake on it",
    "Check the odds at Hollywoodbets",
    "Betway has it at 2.10",
    "I was at the stadium last week",
    "Watched it with my wife",
    "I'm a real person, promise",
    "See https://example.com",
    "Great game #PSL",
  ])("rejects %s", (text) => {
    expect(aiTextAllowed(text)).toBe(false);
  });

  it("does not trip on words that merely contain a banned word", () => {
    expect(aiTextAllowed("Measured, composed build-up play. Better than last season.")).toBe(true);
    expect(aiTextAllowed("Assure nothing; the table is tight.")).toBe(true);
  });
});

describe("scrubForAi", () => {
  it("removes e-mail addresses, phone numbers, links and member handles", () => {
    const out = scrubForAi(
      "Mail me on thabo@example.co.za or 082 123 4567, see https://x.co and ask @sbuda_m06",
    );
    expect(out).not.toMatch(/thabo@|082|https|sbuda_m06/);
    expect(out).toContain("@member");
  });
});

describe("cleanAiText", () => {
  it("returns null for off-voice, short or long text", () => {
    expect(cleanAiText("Guaranteed win for Pirates tonight.", 5, 200)).toBeNull();
    expect(cleanAiText("Too short", 20, 200)).toBeNull();
    expect(cleanAiText("**Lekker** result for the Brazilians, bru.", 10, 200)).toBe(
      "Lekker result for the Brazilians, bru.",
    );
  });
});

describe("aiFixtureLabel", () => {
  it("never passes the PSL sponsor's bookmaker name to an AI writer", () => {
    expect(aiFixtureLabel("Betway Premiership")).toBe("PSL");
    expect(aiFixtureLabel("Premier League")).toBe("Premier League");
  });
});
