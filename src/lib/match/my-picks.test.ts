import { describe, expect, it } from "vitest";

import { groupPicks, mainPick, standing } from "./my-picks";

const row = (id: string, market: string, result: unknown) => ({
  id,
  fixture_id: "f",
  market,
  selection: "home",
  odds: "2.10",
  prediction_results: result as null,
});

describe("own picks on cards", () => {
  it("groups by match and reads the result either way the API nests it", () => {
    const g = groupPicks([
      row("a", "BTTS", null),
      row("b", "1X2", { result: "won" }),
      row("c", "DC", [{ result: "void" }]),
    ]);
    expect(g["f"]!.map((p) => p.result)).toEqual([null, "won", "void"]);
    expect(g["f"]![0]!.odds).toBe(2.1);
    expect(mainPick(g["f"])!.id).toBe("b");
    expect(mainPick(undefined)).toBeNull();
  });
  it("says how a pick stands on a score", () => {
    const s = (market: string, selection: string, h: number, a: number) =>
      standing({ market, selection }, h, a);
    expect(s("1X2", "home", 2, 1)).toBe(true);
    expect(s("1X2", "draw", 2, 1)).toBe(false);
    expect(s("DC", "X2", 1, 1)).toBe(true);
    expect(s("DC", "12", 1, 1)).toBe(false);
    expect(s("OU25", "over", 2, 1)).toBe(true);
    expect(s("OU25", "under", 1, 1)).toBe(true);
    expect(s("BTTS", "yes", 1, 0)).toBe(false);
    expect(s("BTTS", "no", 1, 0)).toBe(true);
    expect(s("HCP", "home", 1, 0)).toBeNull();
  });
});
