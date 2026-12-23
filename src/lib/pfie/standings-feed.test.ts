import { describe, expect, it } from "vitest";

import type { CompletedMatchEvidence } from "./history";
import type { StandingRow } from "./standings";
import {
  ESPN_STANDINGS_LEAGUES,
  STANDINGS_FEED_ONLY_KEYS,
  crossCheckFeedTable,
  feedTableProblem,
  parseEspnStandings,
} from "./standings-feed";
import { runTablesSync, type SyncStatusRow } from "./tables";
import { STANDINGS_COMPETITIONS } from "./standings";

const entry = (
  team: string,
  rank: number,
  [gp, w, d, l, gf, ga, pts]: [number, number, number, number, number, number, number],
) => ({
  team: { displayName: team },
  stats: [
    { name: "rank", value: rank },
    { name: "gamesPlayed", value: gp },
    { name: "wins", value: w },
    { name: "ties", value: d },
    { name: "losses", value: l },
    { name: "pointsFor", value: gf },
    { name: "pointsAgainst", value: ga },
    { name: "points", value: pts },
  ],
});

const payload = (entries: ReturnType<typeof entry>[], season = 2026) => ({
  children: [{ standings: { season, seasonDisplayName: "2026-27", entries } }],
});

const row = (
  team: string,
  position: number,
  [played, won, drawn, lost, goalsFor, goalsAgainst, points]: number[],
): StandingRow => ({
  team,
  position,
  played: played!,
  won: won!,
  drawn: drawn!,
  lost: lost!,
  goalsFor: goalsFor!,
  goalsAgainst: goalsAgainst!,
  points: points!,
});

const match = (
  home: string,
  away: string,
  homeScore: number,
  awayScore: number,
  kickoffAt: string,
): CompletedMatchEvidence => ({
  home,
  away,
  homeScore,
  awayScore,
  kickoffAt,
  matchDate: kickoffAt.slice(0, 10),
});

describe("standings feed parsing", () => {
  it("reads one season table in rank order", () => {
    const rows = parseEspnStandings(
      payload([
        entry("Celtic", 2, [17, 11, 3, 3, 36, 15, 36]),
        entry("Hearts", 1, [17, 12, 3, 2, 33, 13, 39]),
      ]),
      "2026",
      2,
    );
    expect(rows?.map((r) => r.team)).toEqual(["Hearts", "Celtic"]);
    expect(rows?.[0]).toMatchObject({ position: 1, played: 17, won: 12, points: 39 });
  });

  it("refuses another season, a short table or several tables", () => {
    const one = [entry("Celtic", 1, [1, 1, 0, 0, 2, 0, 3])];
    expect(parseEspnStandings(payload(one, 2025), "2026", 1)).toBeNull();
    expect(parseEspnStandings(payload(one), "2026", 2)).toBeNull();
    expect(
      parseEspnStandings(
        {
          children: [
            { standings: { season: 2026, entries: one } },
            { standings: { season: 2026, entries: one } },
          ],
        },
        "2026",
        1,
      ),
    ).toBeNull();
    expect(
      parseEspnStandings(
        {
          children: [
            { standings: { season: 2026, entries: [{ team: { displayName: "X" }, stats: [] }] } },
          ],
        },
        "2026",
        1,
      ),
    ).toBeNull();
  });

  it("checks the arithmetic of the table", () => {
    expect(
      feedTableProblem([row("A", 1, [2, 2, 0, 0, 4, 0, 6]), row("B", 2, [2, 0, 1, 1, 1, 2, 1])], 2),
    ).toBeNull();
    expect(
      feedTableProblem([row("A", 1, [2, 1, 0, 0, 4, 0, 3]), row("B", 2, [2, 0, 1, 1, 1, 2, 1])], 2),
    ).toMatch(/played_not_w_d_l/);
    expect(
      feedTableProblem([row("A", 1, [2, 2, 0, 0, 4, 0, 7]), row("B", 2, [2, 0, 1, 1, 1, 2, 1])], 2),
    ).toMatch(/points_not_record/);
    expect(
      feedTableProblem([row("A", 1, [2, 0, 1, 1, 1, 2, 1]), row("B", 2, [2, 2, 0, 0, 4, 0, 6])], 2),
    ).toMatch(/points_out_of_order/);
    expect(
      feedTableProblem([row("A", 1, [2, 2, 0, 0, 4, 0, 6]), row("B", 1, [2, 0, 1, 1, 1, 2, 1])], 2),
    ).toMatch(/duplicate_position_1/);
    // A points deduction (here 3) is accepted.
    expect(feedTableProblem([row("A", 1, [2, 2, 0, 0, 4, 0, 3])], 1)).toBeNull();
  });

  it("covers every feed-only table with a feed and a team count", () => {
    for (const key of STANDINGS_FEED_ONLY_KEYS) {
      expect(ESPN_STANDINGS_LEAGUES[key], key).toBeTruthy();
      expect(STANDINGS_COMPETITIONS[key]?.teams, key).toBeGreaterThan(0);
    }
  });
});

describe("feed table check against Puntr's verified results", () => {
  const previous = [
    row("Hearts", 1, [16, 11, 3, 2, 31, 13, 36]),
    row("Celtic", 2, [16, 11, 2, 3, 35, 15, 35]),
  ];
  const matches = [
    match("Hearts", "Celtic", 2, 1, "2026-12-13T15:00:00Z"),
    match("Celtic", "Rangers", 0, 0, "2026-11-29T15:00:00Z"),
  ];

  it("publishes when every change is explained by Puntr's results", () => {
    const feed = [
      row("Hearts", 1, [17, 12, 3, 2, 33, 14, 39]),
      row("Celtic", 2, [17, 11, 2, 4, 36, 17, 35]),
    ];
    expect(crossCheckFeedTable({ feed, previous, matches })).toMatchObject({
      ok: true,
      changed: 2,
      confirmed: 2,
    });
  });

  it("refuses when the feed and Puntr disagree on a result", () => {
    const feed = [
      row("Hearts", 1, [17, 11, 4, 2, 32, 14, 37]),
      row("Celtic", 2, [17, 11, 3, 3, 36, 16, 36]),
    ];
    const check = crossCheckFeedTable({ feed, previous, matches });
    expect(check.ok).toBe(false);
    expect(check.reason).toMatch(/results_disagree_Hearts/);
  });

  it("refuses a record that changed with no new match, or went backwards", () => {
    const changed = [row("Hearts", 1, [16, 11, 3, 2, 32, 13, 36]), previous[1]!];
    expect(crossCheckFeedTable({ feed: changed, previous, matches }).reason).toMatch(
      /changed_without_a_match/,
    );
    const backwards = [row("Hearts", 1, [15, 10, 3, 2, 30, 13, 33]), previous[1]!];
    expect(crossCheckFeedTable({ feed: backwards, previous, matches }).reason).toMatch(
      /record_went_backwards/,
    );
  });

  it("allows unchanged tables and a first table", () => {
    expect(crossCheckFeedTable({ feed: previous, previous, matches })).toMatchObject({
      ok: true,
      changed: 0,
    });
    expect(crossCheckFeedTable({ feed: previous, previous: [], matches: [] })).toMatchObject({
      ok: true,
      firstTable: true,
    });
  });

  it("needs at least half of the changed clubs confirmed", () => {
    const feed = [
      row("Hearts", 1, [17, 12, 3, 2, 33, 14, 39]),
      row("Celtic", 2, [17, 11, 2, 4, 36, 17, 35]),
    ];
    expect(crossCheckFeedTable({ feed, previous, matches: [] })).toMatchObject({
      ok: false,
      reason: "too_few_confirmed_0_of_2",
    });
    expect(crossCheckFeedTable({ feed, previous, matches: matches.slice(0, 1) }).ok).toBe(true);
  });

  it("counts only matches after the last table, so a missing result is unconfirmed, not a disagreement", () => {
    // Celtic's new match (a 1-3 loss) is not in Puntr yet; its older 0-0 draw must not stand in for it.
    const older = [
      match("Hearts", "Hibernian", 2, 1, "2026-12-13T15:00:00Z"),
      match("Celtic", "Rangers", 0, 0, "2026-11-29T15:00:00Z"),
    ];
    const feed = [
      row("Hearts", 1, [17, 12, 3, 2, 33, 14, 39]),
      row("Celtic", 2, [17, 11, 2, 4, 36, 18, 35]),
    ];
    expect(crossCheckFeedTable({ feed, previous, matches: older }).reason).toMatch(
      /results_disagree_Celtic/,
    );
    expect(
      crossCheckFeedTable({
        feed,
        previous,
        matches: older,
        previousAt: "2026-12-01T02:00:00+00:00",
      }),
    ).toMatchObject({ ok: true, changed: 2, confirmed: 1, unconfirmed: ["Celtic"] });
  });

  it("still refuses a disagreement after the last table", () => {
    const feed = [
      row("Hearts", 1, [17, 11, 4, 2, 32, 14, 37]),
      row("Celtic", 2, [17, 11, 3, 3, 36, 16, 36]),
    ];
    const check = crossCheckFeedTable({
      feed,
      previous,
      matches,
      previousAt: "2026-12-01T02:00:00Z",
    });
    expect(check.ok).toBe(false);
    expect(check.reason).toMatch(/results_disagree_Hearts/);
  });
});

describe("standings job with the feed", () => {
  const scotland = (pts: number[]) =>
    payload(
      Array.from({ length: 12 }, (_, i) => {
        const won = 12 - i;
        return entry(`Club ${String.fromCharCode(65 + i)}`, i + 1, [
          17,
          won,
          0,
          17 - won,
          won * 2,
          17 - won,
          pts[i] ?? 3 * won,
        ]);
      }),
    );
  const makeDeps = (
    feedPayload: unknown,
    previous: StandingRow[] = [],
    published: { at: string; domain: string } | null = null,
  ) => {
    const records: { ok: boolean; error: string | null; meta: Record<string, unknown> }[] = [];
    const replaced: StandingRow[][] = [];
    const failingLlm = {
      name: "parallel-responses",
      generate: async () => {
        throw new Error("Parallel must not be called for a feed-only table");
      },
    };
    return {
      records,
      replaced,
      deps: {
        search: {
          name: "parallel",
          search: async () => {
            throw new Error("no search");
          },
        },
        extract: null,
        llm: failingLlm,
        now: () => new Date("2026-12-19T06:00:00Z"),
        feedFetch: async () => ({ ok: true, json: async () => feedPayload }),
        store: {
          statuses: async (): Promise<SyncStatusRow[]> => [],
          latestFinished: async () => new Map(),
          knownTeams: async () => [],
          completedCounts: async () => new Map(),
          currentStandings: async () => previous,
          standingsPublished: async () => published,
          verifiedMatches: async () => [],
          replaceStandings: async (input: { rows: StandingRow[] }) => {
            replaced.push(input.rows);
            return input.rows.length;
          },
          insertHistory: async () => 0,
          record: async (
            _job: string,
            _scope: string,
            ok: boolean,
            error: string | null,
            meta: Record<string, unknown>,
          ) => {
            records.push({ ok, error, meta });
          },
        },
      },
    };
  };

  it("publishes a feed-only table without any Parallel call", async () => {
    const { deps, records, replaced } = makeDeps(scotland([]));
    const report = await runTablesSync(deps as never, {
      job: "standings",
      only: ["scottish-prem"],
      maxJobs: 1,
    });
    expect(report.ran[0]).toMatchObject({ job: "standings", key: "scottish-prem", ok: true });
    expect(replaced[0]).toHaveLength(12);
    expect(records.at(-1)?.meta["verdict"]).toBe("feed_first_table");
  });

  it("records a failure for a feed-only table the checks refuse, still without Parallel", async () => {
    const bad = scotland([99]);
    const { deps, records, replaced } = makeDeps(bad);
    const report = await runTablesSync(deps as never, {
      job: "standings",
      only: ["scottish-prem"],
      maxJobs: 1,
    });
    expect(report.ran[0]?.ok).toBe(false);
    expect(replaced).toHaveLength(0);
    expect(records.at(-1)?.ok).toBe(false);
  });

  it("checks a feed-only table as a first table when the last one was read from web pages", async () => {
    // A November table read from pages: Club A's record is ahead of the feed's, so it can't be a baseline.
    const stale = [row("Club A", 1, [18, 13, 0, 5, 26, 5, 39])];
    const fromPages = makeDeps(scotland([]), stale, {
      at: "2026-11-18T02:30:00Z",
      domain: "spfl.co.uk",
    });
    const pages = await runTablesSync(fromPages.deps as never, {
      job: "standings",
      only: ["scottish-prem"],
      maxJobs: 1,
    });
    expect(pages.ran[0]?.ok).toBe(true);
    expect(fromPages.records.at(-1)?.meta["verdict"]).toBe("feed_first_table");

    const fromFeed = makeDeps(scotland([]), stale, {
      at: "2026-12-18T02:30:00Z",
      domain: "espn.com",
    });
    const feed = await runTablesSync(fromFeed.deps as never, {
      job: "standings",
      only: ["scottish-prem"],
      maxJobs: 1,
    });
    expect(feed.ran[0]?.ok).toBe(false);
    expect(fromFeed.replaced).toHaveLength(0);

    // A table of unknown source stays the baseline.
    const unknown = makeDeps(scotland([]), stale, { at: "2026-11-18T02:30:00Z", domain: "" });
    const fromUnknown = await runTablesSync(unknown.deps as never, {
      job: "standings",
      only: ["scottish-prem"],
      maxJobs: 1,
    });
    expect(fromUnknown.ran[0]?.ok).toBe(false);
  });

  it("never runs history or season jobs for feed-only tables", async () => {
    const { deps } = makeDeps(scotland([]));
    const report = await runTablesSync(deps as never, { only: ["scottish-prem"], maxJobs: 4 });
    expect(report.ran.every((item) => item.job === "standings")).toBe(true);
  });
});
