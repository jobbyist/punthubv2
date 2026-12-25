import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { espnScoreboardLines, fetchEspnScoreboardSource } from "./espn";
import { tierOf } from "./provider";
import { normaliseTeam } from "./teams";

const payload = JSON.parse(
  readFileSync(
    new URL("./__fixtures__/espn-bundesliga-scoreboard-2026-12-12.json", import.meta.url),
    "utf8",
  ),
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
    expect(lines).toEqual([
      "2026-12-13 14:30 UTC | 1. FSV Mainz 05 vs SC Freiburg | Scheduled, not started",
    ]);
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
    await fetchEspnScoreboardSource(
      "epl",
      new Date("2026-11-20T00:00:00Z"),
      new Date("2026-12-12T20:00:00Z"),
      {
        fetch: async (url) => {
          asked.push(url.split("dates=")[1]!);
          return { ok: true, json: async () => payload };
        },
      },
    );
    expect(asked).toEqual(["20261209", "20261210", "20261211", "20261212"]);
    const covered = await fetchEspnScoreboardSource(
      "epl",
      new Date("2026-12-09T00:00:00Z"),
      new Date("2026-12-12T20:00:00Z"),
      {
        fetch: async () => ({ ok: true, json: async () => payload }),
      },
    );
    expect(covered!.url).toMatch(/#days=20261209,20261210,20261211,20261212$/);
    const ahead: string[] = [];
    await fetchEspnScoreboardSource(
      "epl",
      new Date("2026-12-13T00:00:00Z"),
      new Date("2026-12-27T00:00:00Z"),
      {
        kind: "fixtures",
        fetch: async (url) => {
          ahead.push(url.split("dates=")[1]!);
          return { ok: true, json: async () => payload };
        },
      },
    );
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

describe("Banyana Banyana in the women's feeds", () => {
  const event = (date: string, home: string, hs: string, away: string, as: string) => ({
    date,
    status: { type: { name: "STATUS_FULL_TIME", completed: true } },
    competitions: [
      {
        competitors: [
          { homeAway: "home", score: hs, team: { displayName: home } },
          { homeAway: "away", score: as, team: { displayName: away } },
        ],
      },
    ],
  });
  const playoffs = {
    events: [
      event("2026-12-05T17:00Z", "South Africa", "3", "Uzbekistan", "0"),
      event("2026-12-05T14:00Z", "Papua New Guinea", "0", "Ghana", "4"),
    ],
  };

  it("names the women's team Banyana Banyana and drops other countries' matches", () => {
    const lines = espnScoreboardLines(playoffs, {
      team: "South Africa",
      rename: { "South Africa": "Banyana Banyana" },
    });
    expect(lines).toEqual([
      "2026-12-05 17:00 UTC | Banyana Banyana 3-0 Uzbekistan | Full time (FT)",
    ]);
    expect(normaliseTeam("Banyana Banyana")).toBe(normaliseTeam("Banyana Banyana®"));
  });

  it("reads the day of an older match that still has open picks", async () => {
    const asked: string[] = [];
    const source = await fetchEspnScoreboardSource(
      "bafana-friendlies",
      new Date("2026-12-01T00:00:00Z"),
      new Date("2026-12-12T19:30:00Z"),
      {
        targetDates: ["2026-12-05", "2026-12-01"],
        fetch: async (url) => {
          asked.push(url);
          return {
            ok: true,
            json: async () =>
              url.includes("fifa.wwcq.ply") && url.endsWith("20261205") ? playoffs : { events: [] },
          };
        },
      },
    );
    expect(asked.some((u) => u.includes("fifa.wwcq.ply") && u.endsWith("dates=20261205"))).toBe(
      true,
    );
    expect(asked.some((u) => u.includes("fifa.friendly.w") && u.endsWith("dates=20261201"))).toBe(
      true,
    );
    expect(source!.text).toContain("Banyana Banyana 3-0 Uzbekistan");
    expect(source!.text).not.toContain("Ghana");
  });
});

describe("ESPN request pacing", () => {
  it("never has more than four requests in flight", async () => {
    let inFlight = 0;
    let peak = 0;
    let calls = 0;
    await fetchEspnScoreboardSource(
      "bafana-friendlies",
      new Date("2026-11-01T00:00:00Z"),
      new Date("2026-12-12T19:30:00Z"),
      {
        targetDates: ["2026-11-28", "2026-12-01", "2026-12-05", "2026-11-20"],
        fetch: async () => {
          calls++;
          inFlight++;
          peak = Math.max(peak, inFlight);
          await new Promise((resolve) => setTimeout(resolve, 5));
          inFlight--;
          return { ok: true, json: async () => ({ events: [] }) };
        },
      },
    );
    expect(calls).toBe(24);
    expect(peak).toBeLessThanOrEqual(4);
  });
});
