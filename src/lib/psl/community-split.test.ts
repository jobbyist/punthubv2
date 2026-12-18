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
    expect(s).toEqual({ total: 5, home: 60, draw: 20, away: 20 });
  });
});
