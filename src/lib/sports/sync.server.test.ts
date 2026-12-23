import { describe, expect, it } from "vitest";

import type { SportsProvider } from "./provider";
import {
  dueStandardResultFixtures,
  RESULTS_LOOKBACK_DAYS,
  PRIORITY_RESULTS_LOOKBACK_HOURS,
  RESULTS_TARGET_FIXTURE_LIMIT,
  syncResults,
  type FixtureStore,
} from "./sync.server";

describe("syncResults lookback", () => {
  it("forwards a forced retry only to the requested competition", async () => {
    const now = new Date("2026-11-28T06:00:00.000Z");
    let received: { only?: string[]; force?: boolean } | null = null;
    const provider = {
      name: "pfie",
      async listResults(_from: Date, _to: Date, options: { only?: string[]; force?: boolean }) {
        received = options;
        return { fixtures: [], calls: 0, skipped: [] };
      },
    } as unknown as SportsProvider;
    const store = {
      async openSince() {
        return [
          {
            provider: "pfie",
            providerRef: "premier-league-1",
            competition: "Premier League",
            home: "Arsenal",
            away: "Chelsea",
            kickoffAt: "2026-11-27T18:00:00.000Z",
          },
        ];
      },
    } as unknown as FixtureStore;

    const report = await syncResults(provider, store, now, { force: true, only: ["epl"] });

    expect(received).toMatchObject({ force: true, only: ["epl"] });
    expect(report.competitionKeys).toEqual(["epl"]);
  });

  it("passes a batch of unresolved fixtures into one targeted PFIE result lookup", async () => {
    const now = new Date("2026-11-28T06:00:00.000Z");
    const open = Array.from({ length: 14 }, (_, i) => ({
      provider: "pfie",
      providerRef: `fixture-${i + 1}`,
      competition: "Premier League",
      home: `Home ${i + 1}`,
      away: `Away ${i + 1}`,
      kickoffAt: new Date(now.getTime() - (i + 2) * 60 * 60_000).toISOString(),
    }));
    let received = null as {
      fixtures?: { home: string; away: string; kickoffAt: string }[];
    } | null;
    const store = {
      async openSince() {
        return open;
      },
    } as unknown as FixtureStore;
    const provider = {
      name: "pfie",
      async listResults(_from: Date, _to: Date, options: { fixtures?: typeof open }) {
        received = options;
        return { fixtures: [], calls: 1, skipped: [] };
      },
    } as unknown as SportsProvider;

    await syncResults(provider, store, now, { force: true, only: ["epl"] });

    expect(RESULTS_TARGET_FIXTURE_LIMIT).toBe(12);
    expect(received?.fixtures).toHaveLength(12);
    expect(received?.fixtures?.[0]?.home).toBe("Home 1");
    expect(received?.fixtures?.[11]?.home).toBe("Home 12");
  });

  it("maps verified result aliases back to every matching stored fixture reference", async () => {
    const now = new Date("2026-11-28T06:00:00.000Z");
    const open = [
      {
        provider: "pfie",
        providerRef: "old-brann-aarhus",
        competition: "UEFA Conference League",
        home: "Brann",
        away: "Aarhus",
        kickoffAt: "2026-11-26T17:45:00.000Z",
      },
      {
        provider: "pfie",
        providerRef: "old-brann-agf",
        competition: "UEFA Conference League",
        home: "Brann",
        away: "AGF",
        kickoffAt: "2026-11-26T17:45:00.000Z",
      },
    ];
    const saved: Record<string, unknown>[] = [];
    const store = {
      async openSince() {
        return open;
      },
      async upsert(rows: Record<string, unknown>[]) {
        saved.push(...rows);
      },
    } as unknown as FixtureStore;
    const provider = {
      name: "pfie",
      async listResults() {
        return {
          calls: 1,
          skipped: [],
          fixtures: [
            {
              provider: "pfie",
              providerRef: "new-brann-agf",
              competition: "UEFA Conference League",
              home: "Brann",
              away: "AGF",
              kickoffAt: "2026-11-26T17:45:00.000Z",
              status: "finished",
              homeScore: 2,
              awayScore: 1,
            },
          ],
        };
      },
    } as unknown as SportsProvider;

    const report = await syncResults(provider, store, now, { force: true, only: ["uecl"] });

    expect(report.upserted).toBe(2);
    expect(saved.map((row) => row["providerRef"]).sort()).toEqual([
      "old-brann-aarhus",
      "old-brann-agf",
    ]);
    expect(
      saved.every((row) => row["home"] === "Brann" && row["kickoffAt"] === open[0]?.kickoffAt),
    ).toBe(true);
  });

  it("persists a verified result when the scheduled fixture has the wrong teams", async () => {
    const now = new Date("2026-11-28T06:00:00.000Z");
    const open = [
      {
        provider: "pfie",
        providerRef: "ligue1:2026:paris-saint-germain:angers-sco",
        competition: "Ligue 1",
        home: "Paris Saint-Germain",
        away: "Angers SCO",
        kickoffAt: "2026-11-22T14:00:00.000Z",
      },
    ];
    const verifiedParisFcResult = {
      provider: "pfie",
      providerRef: "ligue1:2026:paris-fc:angers-sco",
      sport: "soccer",
      competition: "Ligue 1",
      home: "Paris FC",
      away: "Angers SCO",
      kickoffAt: "2026-11-22T14:00:00.000Z",
      status: "finished",
      homeScore: 4,
      awayScore: 0,
    };
    const saved: Record<string, unknown>[] = [];
    const store = {
      async openSince() {
        return open;
      },
      async upsert(rows: Record<string, unknown>[]) {
        saved.push(...rows);
      },
    } as unknown as FixtureStore;
    const provider = {
      name: "pfie",
      async listResults() {
        return { fixtures: [verifiedParisFcResult], calls: 1, skipped: [] };
      },
    } as unknown as SportsProvider;

    const report = await syncResults(provider, store, now, { force: true, only: ["ligue1"] });

    expect(report.upserted).toBe(1);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      providerRef: "ligue1:2026:paris-fc:angers-sco",
      home: "Paris FC",
      away: "Angers SCO",
      status: "finished",
      homeScore: 4,
      awayScore: 0,
    });
  });

  it("rotates bounded result batches so older unresolved fixtures are not starved", async () => {
    const firstRun = new Date("2026-11-28T03:00:00.000Z");
    const open = Array.from({ length: 14 }, (_, index) => ({
      provider: "pfie",
      providerRef: `pfie:fixture:${index + 1}`,
      competition: "Premier League",
      home: `Home ${index + 1}`,
      away: `Away ${index + 1}`,
      kickoffAt: new Date(firstRun.getTime() - (index + 1) * 60 * 60_000).toISOString(),
    }));
    const batches: string[][] = [];
    const store = {
      async openSince() {
        return open;
      },
      async upsert() {},
    } as unknown as FixtureStore;
    const provider = {
      name: "pfie",
      async listResults(
        _from: Date,
        _to: Date,
        options: {
          fixtures?: { home: string; away: string; kickoffAt: string }[];
        },
      ) {
        const refs = (options.fixtures ?? []).map(
          (fixture) => open.find((item) => item.home === fixture.home)?.providerRef ?? "",
        );
        batches.push(refs);
        return { fixtures: [], calls: 1, skipped: [] };
      },
    } as unknown as SportsProvider;

    await syncResults(provider, store, firstRun);
    await syncResults(provider, store, new Date(firstRun.getTime() + 30 * 60_000));

    expect(batches[0]).toHaveLength(RESULTS_TARGET_FIXTURE_LIMIT);
    expect(batches[1]).toHaveLength(14 - RESULTS_TARGET_FIXTURE_LIMIT);
    expect(batches[0]).not.toEqual(batches[1]);
    expect(new Set([...(batches[0] ?? []), ...(batches[1] ?? [])])).toEqual(
      new Set(open.map((item) => item.providerRef)),
    );
  });

  it("keeps unresolved past fixtures in the 30-day verification window", async () => {
    const now = new Date("2026-11-28T06:00:00.000Z");
    const captured: Date[] = [];
    const store = {
      async openSince(value: Date) {
        captured.push(value);
        return [];
      },
    } as unknown as FixtureStore;

    const report = await syncResults({ name: "pfie" } as SportsProvider, store, now);

    expect(report.competitionKeys).toEqual([]);
    expect(RESULTS_LOOKBACK_DAYS).toBe(30);
    expect(captured[0]?.toISOString()).toBe("2026-10-29T06:00:00.000Z");
  });
  it("requests PFIE results for the wider ingestion list outside the main ten", async () => {
    const now = new Date("2026-11-28T06:00:00.000Z");
    const deferred = [
      {
        provider: "pfie",
        providerRef: "saudi-1",
        competition: "Saudi Pro League",
        home: "Al Hilal",
        away: "Al Nassr",
        kickoffAt: "2026-11-27T18:00:00.000Z",
      },
      {
        provider: "pfie",
        providerRef: "primeira-1",
        competition: "Liga Portugal",
        home: "Porto",
        away: "Benfica",
        kickoffAt: "2026-11-27T20:00:00.000Z",
      },
      {
        provider: "pfie",
        providerRef: "eredivisie-1",
        competition: "Eredivisie",
        home: "Ajax",
        away: "PSV",
        kickoffAt: "2026-11-27T19:00:00.000Z",
      },
    ];
    let providerCalls = 0;
    const store = {
      async openSince() {
        return deferred;
      },
    } as unknown as FixtureStore;
    const provider = {
      name: "pfie",
      async listResults() {
        providerCalls += 1;
        return { fixtures: [], calls: 1, skipped: [] };
      },
    } as unknown as SportsProvider;

    const report = await syncResults(provider, store, now);

    expect(providerCalls).toBe(3);
    expect(report.calls).toBe(3);
    expect(report.upserted).toBe(0);
  });

  it("uses the dedicated pending-settlement candidate set and forces a priority verification", async () => {
    const now = new Date("2026-11-28T18:00:00.000Z");
    let priorityRequested = false;
    let prioritySince: Date | null = null;
    let received = null as { only?: string[]; force?: boolean } | null;
    const store = {
      async openSince(since: Date, _now: Date, priority = false) {
        priorityRequested = priority;
        if (priority) prioritySince = since;
        return [
          {
            provider: "pfie",
            providerRef: "championship:lincoln-wolves",
            competition: "EFL Championship",
            home: "Lincoln City",
            away: "Wolves",
            kickoffAt: "2026-11-28T12:30:00.000Z",
          },
        ];
      },
      async upsert() {},
    } as unknown as FixtureStore;
    const provider = {
      name: "pfie",
      async listResults(_from: Date, _to: Date, options: { only?: string[]; force?: boolean }) {
        received = options;
        return { fixtures: [], calls: 1, skipped: [] };
      },
    } as unknown as SportsProvider;

    await syncResults(provider, store, now, { priority: true, only: ["championship"] });

    expect(priorityRequested).toBe(true);
    expect(PRIORITY_RESULTS_LOOKBACK_HOURS).toBe(24);
    expect(prioritySince?.toISOString()).toBe("2026-11-27T18:00:00.000Z");
    expect(received).toMatchObject({ only: ["championship"], priority: true });
    expect(received?.force).toBeUndefined();
  });
});

describe("dueStandardResultFixtures", () => {
  const fx = (kickoffAt: string) => ({ kickoffAt });
  const fresh = fx("2026-12-12T15:00:00Z");
  const stale = fx("2026-12-08T15:00:00Z");
  it("skips matches more than 72 hours old outside the six-hourly slot", () => {
    expect(dueStandardResultFixtures([fresh, stale], new Date("2026-12-12T19:37:00Z"))).toEqual([
      fresh,
    ]);
  });
  it("includes them every six hours", () => {
    expect(dueStandardResultFixtures([fresh, stale], new Date("2026-12-12T18:37:00Z"))).toEqual([
      fresh,
      stale,
    ]);
  });
  it("keeps a match exactly 72 hours old", () => {
    const edge = fx("2026-12-09T19:37:00Z");
    expect(dueStandardResultFixtures([edge], new Date("2026-12-12T19:37:00Z"))).toEqual([edge]);
  });
});

describe("syncResults duplicate spellings", () => {
  it("gives a verified final to the same match stored under a known alias of one club", async () => {
    const now = new Date("2026-12-18T21:30:00.000Z");
    const open = [
      {
        provider: "pfie",
        providerRef: "caf-cl:2026:tunis:petro-de-luanda",
        competition: "CAF Champions League",
        home: "ES Tunis",
        away: "Petro de Luanda",
        kickoffAt: "2026-12-18T19:00:00.000Z",
      },
      {
        provider: "pfie",
        providerRef: "caf-cl:2026:tunis:petro-atletico",
        competition: "CAF Champions League",
        home: "ES Tunis",
        away: "Petro Atlético",
        kickoffAt: "2026-12-18T19:00:00.000Z",
      },
      {
        provider: "pfie",
        providerRef: "caf-cl:2026:pyramids:al-hilal-omdurman",
        competition: "CAF Champions League",
        home: "Pyramids FC",
        away: "Al Hilal Omdurman",
        kickoffAt: "2026-12-18T19:00:00.000Z",
      },
    ];
    const saved: {
      providerRef: string;
      homeScore: number | null;
      awayScore: number | null;
      status: string;
    }[] = [];
    const provider = {
      name: "pfie",
      async listFeedFinals() {
        return {
          fixtures: [
            {
              provider: "pfie",
              providerRef: "caf-cl:2026:tunis:petro-de-luanda",
              sport: "soccer",
              competition: "CAF Champions League",
              home: "ES Tunis",
              away: "Petro de Luanda",
              kickoffAt: "2026-12-18T19:00:00.000Z",
              status: "finished",
              homeScore: 4,
              awayScore: 3,
            },
          ],
          calls: 0,
          skipped: [],
        };
      },
      async listResults() {
        throw new Error("feed-only runs must not call listResults");
      },
    } as unknown as SportsProvider;
    const store = {
      async openSince() {
        return open;
      },
      async upsert(rows: typeof saved) {
        saved.push(...rows);
      },
    } as unknown as FixtureStore;

    const report = await syncResults(provider, store, now, { priority: true, feedOnly: true });

    expect(report.upserted).toBe(2);
    expect(saved.map((r) => [r.providerRef, r.status, r.homeScore, r.awayScore]).sort()).toEqual([
      ["caf-cl:2026:tunis:petro-atletico", "finished", 4, 3],
      ["caf-cl:2026:tunis:petro-de-luanda", "finished", 4, 3],
    ]);
    // A different club at the same kick-off is never given another match's result.
    expect(saved.some((r) => r.providerRef === "caf-cl:2026:pyramids:al-hilal-omdurman")).toBe(
      false,
    );
  });
});

describe("syncResults feed-only mode", () => {
  it("reports a competition it skips because the provider has no scoreboard feed", async () => {
    const now = new Date("2026-12-18T21:30:00.000Z");
    const provider = {
      name: "pfie",
      async listResults() {
        throw new Error("feed-only runs must not call listResults");
      },
    } as unknown as SportsProvider;
    const store = {
      async openSince() {
        return [
          {
            provider: "pfie",
            providerRef: "bundesliga:2026:bayern-munich:werder-bremen",
            competition: "Bundesliga",
            home: "Bayern München",
            away: "Werder Bremen",
            kickoffAt: "2026-12-18T19:30:00.000Z",
          },
        ];
      },
    } as unknown as FixtureStore;

    const report = await syncResults(provider, store, now, { priority: true, feedOnly: true });

    expect(report.upserted).toBe(0);
    expect(report.skipped).toEqual([
      {
        key: "bundesliga",
        reason: "no structured scoreboard feed; left for the usual results run",
      },
    ]);
  });
});
