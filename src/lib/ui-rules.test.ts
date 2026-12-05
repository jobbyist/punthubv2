import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { packFor, safeReturnPath } from "@/lib/topup";
import { pickPrompt, type PromptInput } from "@/lib/ui-rules";

const base: PromptInput = {
  segment: "member-active",
  signals: { balance: 10, pro: false, onBreak: false },
  lastMatchId: "abc",
  hasFavourites: false,
  dismissed: () => false,
};

describe("member prompts", () => {
  it("shows nothing to guests, unknown members or members on a break", () => {
    expect(pickPrompt({ ...base, segment: "guest-first" })).toBeNull();
    expect(pickPrompt({ ...base, signals: null })).toBeNull();
    expect(pickPrompt({ ...base, signals: { balance: 1, pro: false, onBreak: true } })).toBeNull();
  });

  it("shows one prompt in priority order and respects dismissal", () => {
    expect(pickPrompt({ ...base, segment: "member-onboarding" })).toBe("firstPick");
    const low = { ...base, signals: { balance: 2, pro: false, onBreak: false } };
    expect(pickPrompt(low)).toBe("lowBalance");
    expect(pickPrompt({ ...low, dismissed: (k) => k === "lowBalance" })).toBe("resumeMatch");
    expect(pickPrompt({ ...base, lastMatchId: null })).toBe("favourites");
  });

  it("never upsells Pro members or people without credits", () => {
    expect(pickPrompt({ ...base, signals: { balance: 1, pro: true, onBreak: false } })).toBe(
      "resumeMatch",
    );
    expect(pickPrompt({ ...base, signals: { balance: 0, pro: false, onBreak: false } })).toBe(
      "resumeMatch",
    );
  });
});

describe("quick top-up", () => {
  it("preselects the smallest pack that covers the shortfall", () => {
    expect(packFor()).toBe("starter");
    expect(packFor(40)).toBe("matchday");
    expect(packFor(500)).toBe("season");
  });

  it("only returns to same-site paths", () => {
    expect(safeReturnPath("/match/123")).toBe("/match/123");
    expect(safeReturnPath("//evil.example")).toBeNull();
    expect(safeReturnPath("https://evil.example")).toBeNull();
    expect(safeReturnPath("/wallet")).toBeNull();
  });
});

describe("analytics properties", () => {
  it("keeps the properties the new components send", () => {
    const sql = readFileSync(
      "supabase/migrations/20261205160000_analytics_properties_inventory.sql",
      "utf8",
    );
    for (const key of ["placement", "feature", "plan", "bookmaker", "destination", "segment"])
      expect(sql).toContain(`'${key}'`);
  });
});
