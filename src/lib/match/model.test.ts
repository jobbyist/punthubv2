import { describe, expect, it } from "vitest";

import type { FinishedRow } from "./form";
import { matchModel } from "./model";

const KICKOFF = "2026-12-12T15:00:00Z";
const games = (team: string, n: number, f: number, a: number, month = "11"): FinishedRow[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${team}-${i}`,
    competition: "PSL",
    home: team,
    away: `Opponent ${i}`,
    kickoff_at: `2026-${month}-${String(i + 1).padStart(2, "0")}T15:00:00Z`,
    home_score: f,
    away_score: a,
  }));

describe("matchModel", () => {
  it("gives no reading below five results a side", () => {
    const rows = [...games("A", 10, 2, 0), ...games("B", 4, 1, 1)];
    expect(matchModel(rows, "A", "B", KICKOFF)).toBeNull();
  });

  it("leans to the stronger record, from either venue", () => {
    const rows = [...games("A", 10, 3, 0), ...games("B", 10, 0, 3)];
    expect(matchModel(rows, "A", "B", KICKOFF)).toMatchObject({ read: "home", confidence: 100 });
    expect(matchModel(rows, "B", "A", KICKOFF)?.read).toBe("away");
  });

  it("calls matched sides too close, with a low score", () => {
    const rows = [...games("A", 10, 1, 1), ...games("B", 10, 1, 1)];
    const m = matchModel(rows, "A", "B", KICKOFF);
    expect(m?.read).toBe("even");
    expect(m?.confidence).toBeLessThan(50);
  });

  it("lowers the score for old results", () => {
    const rows = [...games("A", 10, 3, 0, "06"), ...games("B", 10, 0, 3, "06")];
    expect(matchModel(rows, "A", "B", KICKOFF)).toMatchObject({ stale: true, confidence: 70 });
  });

  it("ignores results on or after kick-off and duplicates", () => {
    const four = games("B", 4, 1, 1);
    const rows = [
      ...games("A", 10, 1, 0),
      ...four,
      ...four,
      ...games("B", 3, 5, 0, "12").map((r) => ({ ...r, kickoff_at: KICKOFF })),
    ];
    expect(matchModel(rows, "A", "B", KICKOFF)).toBeNull();
  });
});
