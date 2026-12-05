import { describe, expect, it } from "vitest";

import { fillQuestion, matchesQuestion, needsTeams } from "./punt-ai-quality";

describe("PUNT AI quality checklist", () => {
  it("fills team names and keeps the placeholder until one is given", () => {
    expect(fillQuestion("Preview {home} vs {away}", "Arsenal", "")).toBe(
      "Preview Arsenal vs {away}",
    );
    expect(needsTeams("What do credits cost?")).toBe(false);
  });
  it("matches a stored chat to its checklist question", () => {
    expect(matchesQuestion("Preview {home} vs {away}", "preview  Arsenal vs Chelsea")).toBe(true);
    expect(matchesQuestion("What do credits cost?", "What do credits cost?")).toBe(true);
    expect(matchesQuestion("What do credits cost?", "What do credits costs")).toBe(false);
  });
});
