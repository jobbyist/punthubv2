import { describe, expect, it } from "vitest";

import type { SportsProvider } from "../sports/provider";
import { syncResults, type FixtureStore } from "../sports/sync.server";
import { corroborate } from "./corroborate";
import { validateObservations } from "./extract";
import { selectSources } from "./provider";
import { validateTables } from "./standings";
import { normaliseTeam } from "./teams";
import type { PfieSource, RawObservation } from "./types";

const source = (text: string): PfieSource => ({
  index: 1,
  url: "https://www.psl.co.za/fixtures",
  domain: "psl.co.za",
  tier: "official",
  text,
});

const observation = (over: Partial<RawObservation>): RawObservation => ({
  source: 1,
  home: "Golden Arrows",
  away: "Kruger United",
  date: "2026-12-12",
  time: null,
  tz: null,
  status: "scheduled",
  homeScore: 0,
  awayScore: 0,
  quote: "Golden Arrows v Kruger United",
  ...over,
});

const window = {
  from: new Date("2026-12-05T00:00:00Z"),
  to: new Date("2026-12-20T00:00:00Z"),
  now: new Date("2026-12-05T10:00:00Z"),
};

describe("fixture ingestion", () => {
  it("keeps an unplayed fixture whose score fields were filled with 0-0", () => {
    const result = validateObservations([observation({})], [source("Golden Arrows v Kruger United")], window);
    expect(result.rejected).toEqual([]);
    expect(result.accepted[0]).toMatchObject({ status: "scheduled", homeScore: null, awayScore: null });
  });

  it("still rejects a real score on an unfinished match", () => {
    const result = validateObservations(
      [observation({ homeScore: 2 })],
      [source("Golden Arrows v Kruger United")],
      window,
    );
    expect(result.rejected[0]?.reason).toBe("score_on_unfinished_match");
  });
});

describe("team names", () => {
  it("resolves the publisher spellings that blocked results", () => {
    expect(normaliseTeam("Sporting CP")).toBe(normaliseTeam("Sporting"));
    expect(normaliseTeam("Sporting Clube de Portugal")).toBe(normaliseTeam("Sporting"));
    expect(normaliseTeam("Al-Qadisiyah FC")).toBe(normaliseTeam("Al Qadsiah"));
    expect(normaliseTeam("Al Hazm")).toBe(normaliseTeam("Al Hazem"));
    expect(normaliseTeam("Sporting Kansas City")).not.toBe(normaliseTeam("Sporting"));
  });
});

describe("pipe standings tables", () => {
  it("finds the team inside its own table cell", () => {
    const names = ["RB Leipzig", "Borussia Dortmund"];
    const text = [
      "POS | TEAM | P | W | D | L | GF | GA | PTS",
      "1 | RB Leipzig | 12 | 9 | 2 | 1 | 30 | 10 | 29",
      "2 | Borussia Dortmund | 12 | 8 | 2 | 2 | 25 | 12 | 26",
    ].join("\n");
    const rows = names.map((team, i) => ({
      source: 1,
      position: i + 1,
      team,
      played: 12,
      won: 9 - i,
      drawn: 2,
      lost: 1 + i,
      goalsFor: 30 - 5 * i,
      goalsAgainst: 10 + 2 * i,
      points: 29 - 3 * i,
      quote: "",
    }));
    const result = validateTables(rows, [{ ...source(text), domain: "espn.com", tier: "trusted" }], 2, names);
    expect(result.rejected).toEqual([]);
    expect(result.tables).toHaveLength(1);
  });
});

describe("settlement result polling", () => {
  it("reads several competitions at once and survives one failing", async () => {
    const kickoffAt = "2026-12-05T13:00:00Z";
    const open = ["Premier League", "La Liga", "Serie A"].map((competition, i) => ({
      provider: "pfie",
      providerRef: String(i),
      competition,
      home: "A" + i,
      away: "B" + i,
      kickoffAt,
    }));
    let active = 0;
    let peak = 0;
    const make = (): SportsProvider =>
      ({
        name: "pfie",
        listResults: async (_from: Date, _to: Date, opts: { only: string[] }) => {
          peak = Math.max(peak, ++active);
          await new Promise((resolve) => setTimeout(resolve, 5));
          active--;
          if (opts.only[0] === "laliga") throw new Error("boom");
          return { fixtures: [], calls: 1, skipped: [] };
        },
      }) as unknown as SportsProvider;
    const store = { openSince: async () => open } as unknown as FixtureStore;
    const report = await syncResults(make(), store, new Date("2026-12-05T15:00:00Z"), {
      priority: true,
      concurrency: 3,
      createWorker: async () => make(),
    });
    expect(peak).toBe(3);
    expect(report.skipped).toHaveLength(1);
    expect(report.skipped).toEqual([{ key: "laliga", reason: "failed; next run" }]);
  });
});

describe("stored final scores", () => {
  it("is never blanked by a later run that verifies no score", () => {
    const accepted = validateObservations(
      [observation({ date: "2026-12-04", time: "18:00", tz: "SAST", homeScore: null, awayScore: null })],
      [source("Golden Arrows v Kruger United 4 December 18:00 SAST")],
      { ...window, from: new Date("2026-12-01T00:00:00Z") },
    ).accepted;
    expect(accepted).toHaveLength(1);
    const { decisions } = corroborate({
      competitionKey: "psl",
      season: 2026,
      observations: accepted,
      known: [
        {
          providerRef: "x",
          home: "Golden Arrows",
          away: "Kruger United",
          kickoffAt: "2026-12-04T16:00:00.000Z",
          status: "finished",
        },
      ],
    });
    expect(decisions[0]).toMatchObject({ status: "finished", publish: false });
  });
});

describe("result sources", () => {
  const list = (tiers: Array<"official" | "trusted" | "other">) => tiers.map((tier, i) => ({ tier, i }));

  it("leaves room for other publishers beside the official site", () => {
    const picked = selectSources(
      list(["official", "official", "official", "official", "official", "official", "trusted", "trusted"]),
      "results",
    );
    expect(picked.map((s) => s.i)).toEqual([0, 1, 2, 3, 6, 7]);
  });

  it("uses official pages when nothing else was found", () => {
    expect(selectSources(list(Array(8).fill("official")), "results")).toHaveLength(6);
  });
});

describe("national team names", () => {
  it("matches the women's team under the names sites print, and keeps the men's team apart", () => {
    expect(normaliseTeam("Banyana Banyana®")).toBe(normaliseTeam("Banyana Banyana"));
    expect(normaliseTeam("South Africa Women")).toBe(normaliseTeam("Banyana Banyana"));
    expect(normaliseTeam("South Africa W")).toBe(normaliseTeam("Banyana Banyana"));
    expect(normaliseTeam("South Africa")).not.toBe(normaliseTeam("Banyana Banyana"));
  });
});
