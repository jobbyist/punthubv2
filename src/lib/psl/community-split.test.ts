import { describe, expect, it } from "vitest";

import { communitySplit } from "./community-split";

const p = (selection: string) => ({ market: "1X2", selection });

describe("communitySplit", () => {
  it("hides the split below the minimum sample", () => {
    expect(communitySplit([p("home"), p("home"), p("draw"), p("away")])).toBeNull();
  });
  it("returns percentages from the minimum sample, ignoring other markets", () => {
    const s = communitySplit([
      p("home"),
      p("home"),
      p("home"),
      p("draw"),
      p("away"),
      { market: "OU", selection: "over" },
    ]);
    expect(s).toEqual({ total: 5, home: 60, draw: 20, away: 20, members: 5, ai: 0 });
  });
  it("counts AI tipsters and says how many there are", () => {
    const ai = (selection: string) => ({ ...p(selection), is_ai_participant: true });
    expect(communitySplit([p("home"), ai("home"), ai("home"), ai("draw"), ai("away")])).toEqual({
      total: 5,
      home: 60,
      draw: 20,
      away: 20,
      members: 1,
      ai: 4,
    });
  });
});
