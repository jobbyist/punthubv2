import { describe, expect, it } from "vitest";

import { buildPuntAiPrompts, summarise, teamsNamedIn } from "./punt-ai-prompts";

const now = new Date("2026-12-04T12:00:00Z");
const fixture = (id: string, home: string, away: string) => ({
  id,
  home,
  away,
  competition: "EPL",
  kickoffAt: "2026-12-06T15:00:00Z",
});
const base = { teams: [], fixtures: [], openPicks: [], settled: [], popular: [], now };

describe("PUNT AI personal prompts", () => {
  it("leads with the member's own teams and numbers", () => {
    const prompts = buildPuntAiPrompts({
      ...base,
      teams: ["Chelsea", "Kaizer Chiefs"],
      fixtures: [fixture("1", "Chelsea FC", "Everton"), fixture("2", "Kaizer Chiefs", "AmaZulu")],
      settled: [
        { market: "1X2", result: "won", units: 0.8, settledAt: "2026-12-01T00:00:00Z" },
        { market: "1X2", result: "lost", units: -1, settledAt: "2026-12-02T00:00:00Z" },
        { market: "BTTS", result: "won", units: 0.7, settledAt: "2026-12-03T00:00:00Z" },
      ],
    });
    expect(prompts[0]).toMatchObject({ key: "teamMatch", params: { home: "Chelsea FC" } });
    expect(prompts.filter((p) => p.kind === "insight").map((p) => p.key)).toEqual([
      "form",
      "markets",
    ]);
    expect(prompts.length).toBeLessThanOrEqual(6);
  });

  it("still gives a new member relevant prompts without inventing a record", () => {
    const prompts = buildPuntAiPrompts({
      ...base,
      popular: [fixture("9", "Arsenal", "Spurs")],
      fixtures: [fixture("9", "Arsenal", "Spurs"), fixture("8", "Milan", "Roma")],
    });
    expect(prompts.every((p) => p.kind === "ask")).toBe(true);
    expect(prompts.map((p) => p.key)).toEqual(["popularMatch", "nextMatch", "howLock"]);
  });

  it("ignores void picks in the win rate", () => {
    expect(
      summarise([
        { market: "DC", result: "void", units: 0, settledAt: "" },
        { market: "DC", result: "won", units: 0.5, settledAt: "" },
      ]),
    ).toEqual({ settled: 1, wins: 1, winRate: 100, units: 0.5 });
  });

  it("finds team names inside a question", () => {
    expect(teamsNamedIn("Latest news for Kaizer Chiefs?", ["Kaizer Chiefs", "Arsenal"])).toEqual([
      "Kaizer Chiefs",
    ]);
  });
});
