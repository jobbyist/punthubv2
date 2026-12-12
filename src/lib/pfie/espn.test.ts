import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { espnScoreboardLines, fetchEspnScoreboardSource } from "./espn";
import { tierOf } from "./provider";
import { normaliseTeam } from "./teams";

const payload = JSON.parse(
  readFileSync(new URL("./__fixtures__/espn-bundesliga-scoreboard-2026-12-12.json", import.meta.url), "utf8"),
) as unknown;

describe("ESPN scoreboard source", () => {
  it("prints finals with UTC kick-offs and leaves in-play matches out", () => {
    const lines = espnScoreboardLines(payload);
    expect(lines).toContain("2026-12-12 14:30 UTC | FC Cologne 4-1 RB Leipzig | Full time (FT)");
    expect(lines).toHaveLength(4);
    expect(lines.join("\n")).not.toContain("Mönchengladbach");
  });

  it("never prints a score for a match that has not finished", () => {
    const lines = espnScoreboardLines({
      events: [
        {
          date: "2026-12-13T14:30Z",
          status: { type: { name: "STATUS_SCHEDULED", completed: false } },
          competitions: [
            {
              competitors: [
                { homeAway: "home", score: "0", team: { displayName: "1. FSV Mainz 05" } },
                { homeAway: "away", score: "0", team: { displayName: "SC Freiburg" } },
              ],
            },
          ],
        },
      ],
    });
    expect(lines).toEqual(["2026-12-13 14:30 UTC | 1. FSV Mainz 05 vs SC Freiburg | Scheduled, not started"]);
  });

  it("is one trusted publisher, never official", async () => {
    const source = await fetchEspnScoreboardSource(
      "bundesliga",
      new Date("2026-12-12T00:00:00Z"),
      new Date("2026-12-12T23:00:00Z"),
      { fetch: async () => ({ ok: true, json: async () => payload }) },
    );
    expect(source).toMatchObject({ domain: "espn.com", tier: "trusted", via: "api" });
    expect(tierOf("espn.com", ["bundesliga.com"])).toBe("trusted");
    expect(source!.url).toContain("ger.1/scoreboard?dates=20261212#days=20261212");
  });

  it("asks one day at a time, at most four days", async () => {
    const asked: string[] = [];
    await fetchEspnScoreboardSource("epl", new Date("2026-11-20T00:00:00Z"), new Date("2026-12-12T20:00:00Z"), {
      fetch: async (url) => {
        asked.push(url.split("dates=")[1]!);
        return { ok: true, json: async () => payload };
      },
    });
    expect(asked).toEqual(["20261209", "20261210", "20261211", "20261212"]);
    const covered = await fetchEspnScoreboardSource("epl", new Date("2026-12-09T00:00:00Z"), new Date("2026-12-12T20:00:00Z"), {
      fetch: async () => ({ ok: true, json: async () => payload }),
    });
    expect(covered!.url).toMatch(/#days=20261209,20261210,20261211,20261212$/);
    const ahead: string[] = [];
    await fetchEspnScoreboardSource("epl", new Date("2026-12-13T00:00:00Z"), new Date("2026-12-27T00:00:00Z"), {
      kind: "fixtures",
      fetch: async (url) => {
        ahead.push(url.split("dates=")[1]!);
        return { ok: true, json: async () => payload };
      },
    });
    expect(ahead).toEqual(["20261213", "20261214", "20261215", "20261216"]);
  });

  it("returns nothing for unmapped competitions or failed calls", async () => {
    expect(await fetchEspnScoreboardSource("urc", new Date(), new Date())).toBeNull();
    const failed = await fetchEspnScoreboardSource("epl", new Date(), new Date(), {
      fetch: async () => {
        throw new Error("network");
      },
    });
    expect(failed).toBeNull();
  });

  it("ESPN's English club names resolve to the stored ones", () => {
    expect(normaliseTeam("FC Cologne")).toBe(normaliseTeam("1. FC Köln"));
  });
});
