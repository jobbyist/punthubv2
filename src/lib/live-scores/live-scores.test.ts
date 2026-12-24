import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

import {
  expectsLiveScore,
  fixturesInWindow,
  inPollWindow,
  isFeedStale,
  liveScoreVisible,
  matchFeedToFixtures,
  planPoll,
  secondaryCandidates,
  STALE_AFTER_MS,
  type WindowFixture,
} from "./core";
import { apiSportsLiveMatches, cleanMinute, espnLiveMatches } from "./feeds";
import { runLiveScorePoll, type LiveStore } from "./poller";

const KICK = "2026-12-13T15:00:00.000Z";
const at = (iso: string) => new Date(iso);
const fx = (over: Partial<WindowFixture> = {}): WindowFixture => ({
  id: "f1",
  competition: "Premier League",
  home: "Arsenal",
  away: "Chelsea",
  kickoff_at: KICK,
  status: "scheduled",
  ...over,
});

describe("poll window", () => {
  it("opens 15 minutes before kick-off and closes 3 hours after", () => {
    expect(inPollWindow(fx(), at("2026-12-13T14:44:59Z"))).toBe(false);
    expect(inPollWindow(fx(), at("2026-12-13T14:45:00Z"))).toBe(true);
    expect(inPollWindow(fx(), at("2026-12-13T18:00:00Z"))).toBe(true);
    expect(inPollWindow(fx(), at("2026-12-13T18:00:01Z"))).toBe(false);
  });
  it("never polls finished, postponed, abandoned or cancelled fixtures", () => {
    for (const status of ["finished", "postponed", "abandoned", "cancelled"]) {
      expect(fixturesInWindow([fx({ status })], at("2026-12-13T15:30:00Z"))).toEqual([]);
    }
  });
  it("makes one request per competition feed per kick-off day, not one per match", () => {
    const plan = planPoll(
      [
        fx({ id: "a" }),
        fx({ id: "b", home: "Spurs", away: "Everton" }),
        fx({ id: "c", competition: "Serie A", home: "Roma", away: "Lazio" }),
      ],
      at("2026-12-13T15:20:00Z"),
      () => true,
    );
    expect(plan.espn.map((e) => [e.key, e.days])).toEqual([
      ["epl", ["20261213"]],
      ["seriea", ["20261213"]],
    ]);
  });
  it("says a started match should have a score, and a match about to start should not", () => {
    expect(expectsLiveScore(fx(), at("2026-12-13T14:50:00Z"))).toBe(false);
    expect(expectsLiveScore(fx(), at("2026-12-13T15:05:00Z"))).toBe(true);
  });
});

const espnPayload = (over: Record<string, unknown> = {}) => ({
  events: [
    {
      date: KICK,
      status: { displayClock: "67'", type: { name: "STATUS_SECOND_HALF", state: "in" } },
      competitions: [
        {
          competitors: [
            { homeAway: "home", score: "1", team: { displayName: "Arsenal" } },
            { homeAway: "away", score: "0", team: { displayName: "Chelsea" } },
          ],
        },
      ],
      ...over,
    },
  ],
});

describe("feeds", () => {
  it("reads an ESPN in-play match with score and minute", () => {
    expect(espnLiveMatches(espnPayload())).toEqual([
      {
        home: "Arsenal",
        away: "Chelsea",
        kickoffAt: KICK,
        homeScore: 1,
        awayScore: 0,
        state: "in_play",
        minute: "67'",
        source: "espn",
      },
    ]);
  });
  it("leaves out matches that have not started and scores it does not print", () => {
    expect(
      espnLiveMatches(
        espnPayload({ status: { type: { name: "STATUS_SCHEDULED", state: "pre" } } }),
      ),
    ).toEqual([]);
    const noScore = espnPayload();
    (
      noScore.events[0] as { competitions: { competitors: { score: string }[] }[] }
    ).competitions[0]!.competitors[0]!.score = "";
    expect(espnLiveMatches(noScore)).toEqual([]);
  });
  it("marks half time and full time", () => {
    expect(
      espnLiveMatches(
        espnPayload({ status: { type: { name: "STATUS_HALFTIME", state: "in" } } }),
      )[0]?.state,
    ).toBe("half_time");
    expect(
      espnLiveMatches(
        espnPayload({ status: { type: { name: "STATUS_FULL_TIME", state: "post" } } }),
      )[0]?.state,
    ).toBe("finished");
  });
  it("reads API-Sports live fixtures", () => {
    const body = {
      response: [
        {
          fixture: { date: KICK, status: { short: "2H", elapsed: 70 } },
          teams: { home: { name: "Arsenal" }, away: { name: "Chelsea" } },
          goals: { home: 2, away: 1 },
        },
        {
          fixture: { date: KICK, status: { short: "NS", elapsed: null } },
          teams: { home: { name: "A" }, away: { name: "B" } },
          goals: { home: null, away: null },
        },
      ],
    };
    const out = apiSportsLiveMatches(body);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      homeScore: 2,
      awayScore: 1,
      minute: "70'",
      source: "apisports",
    });
  });
  it("only keeps a clean minute", () => {
    expect(cleanMinute("45'+2'")).toBe("45+2'");
    expect(cleanMinute("<b>9</b>")).toBeNull();
  });
});

describe("matching", () => {
  it("matches the same two clubs by normalised name and never guesses a near miss", () => {
    const rows = matchFeedToFixtures(
      [fx({ home: "Manchester City", away: "Tottenham Hotspur" })],
      [
        {
          home: "Man City",
          away: "Spurs",
          kickoffAt: KICK,
          homeScore: 1,
          awayScore: 1,
          state: "in_play",
          minute: "10'",
          source: "espn",
        },
      ],
      "2026-12-13T15:10:00Z",
    );
    expect(rows).toHaveLength(1);
    expect(
      matchFeedToFixtures(
        [fx()],
        [
          {
            home: "Arsenal",
            away: "Everton",
            kickoffAt: KICK,
            homeScore: 0,
            awayScore: 0,
            state: "in_play",
            minute: null,
            source: "espn",
          },
        ],
        "x",
      ),
    ).toEqual([]);
  });
});

describe("source fallback", () => {
  const plan = planPoll(
    [
      fx({ id: "espn-covered" }),
      fx({ id: "no-feed", competition: "Carling Knockout", home: "A", away: "B" }),
    ],
    at("2026-12-13T15:30:00Z"),
    (k) => k === "epl",
  );
  it("uses the secondary only for matches the primary does not cover or has not scored after 10 minutes", () => {
    expect(
      secondaryCandidates(plan, new Set(), true, at("2026-12-13T15:30:00Z"))
        .map((f) => f.id)
        .sort(),
    ).toEqual(["espn-covered", "no-feed"]);
    expect(
      secondaryCandidates(plan, new Set(["espn-covered"]), true, at("2026-12-13T15:30:00Z")).map(
        (f) => f.id,
      ),
    ).toEqual(["no-feed"]);
    expect(
      secondaryCandidates(plan, new Set(), true, at("2026-12-13T15:05:00Z")).map((f) => f.id),
    ).toEqual(["no-feed"]);
  });
  it("asks the secondary nothing while its display is not allowed", () => {
    expect(secondaryCandidates(plan, new Set(), false, at("2026-12-13T15:30:00Z"))).toEqual([]);
  });
});

describe("stale feed", () => {
  const now = at("2026-12-13T15:30:00Z");
  it("is stale only when fixtures are in play and the last good answer is over 5 minutes old", () => {
    const old = new Date(now.getTime() - STALE_AFTER_MS - 1000).toISOString();
    const fresh = new Date(now.getTime() - 60_000).toISOString();
    const start = at("2026-12-13T14:45:00Z");
    expect(isFeedStale({ fixturesInPlay: 2, lastOkAt: old, windowStartedAt: start, now })).toBe(
      true,
    );
    expect(isFeedStale({ fixturesInPlay: 2, lastOkAt: fresh, windowStartedAt: start, now })).toBe(
      false,
    );
    expect(isFeedStale({ fixturesInPlay: 0, lastOkAt: old, windowStartedAt: null, now })).toBe(
      false,
    );
  });
  it("does not blame yesterday's last answer at the first poll of a match day", () => {
    const yesterday = "2026-12-12T20:00:00Z";
    expect(
      isFeedStale({
        fixturesInPlay: 1,
        lastOkAt: yesterday,
        windowStartedAt: at("2026-12-13T15:28:00Z"),
        now,
      }),
    ).toBe(false);
    expect(
      isFeedStale({
        fixturesInPlay: 1,
        lastOkAt: yesterday,
        windowStartedAt: at("2026-12-13T15:20:00Z"),
        now,
      }),
    ).toBe(true);
  });
  it("hides a score that has gone stale, and one whose verified result is in", () => {
    const row = { fetched_at: "2026-12-13T15:29:00Z" };
    expect(liveScoreVisible(row, "scheduled", now)).toBe(true);
    expect(liveScoreVisible({ fetched_at: "2026-12-13T15:20:00Z" }, "scheduled", now)).toBe(false);
    expect(liveScoreVisible(row, "finished", now)).toBe(false);
    expect(liveScoreVisible(null, "scheduled", now)).toBe(false);
  });
});

function memoryStore(
  over: Partial<{ enabled: boolean; fixtures: WindowFixture[]; lastOk: string | null }> = {},
) {
  const written: unknown[] = [];
  const health: Record<string, unknown> = {};
  const store: LiveStore = {
    settings: async () => ({ enabled: over.enabled ?? true, apisportsDisplay: false }),
    windowFixtures: async () => over.fixtures ?? [fx()],
    upsertScores: async (rows) => void written.push(...rows),
    deleteOlderThan: async () => undefined,
    health: async () => ({ last_attempt_at: null, last_ok_at: over.lastOk ?? null }),
    recordHealth: async (source, h) => void (health[source] = h),
  };
  return { store, written, health };
}
const feedsFor = () => [{ league: "eng.1" }];
const okFetch = async () => ({ ok: true, json: async () => espnPayload() });

describe("poller", () => {
  const now = () => at("2026-12-13T15:30:00Z");
  it("does nothing when the kill switch is off", async () => {
    const m = memoryStore({ enabled: false });
    const fetch = vi.fn(okFetch);
    const r = await runLiveScorePoll({ store: m.store, now, fetch, espnFeedsFor: feedsFor });
    expect(r.skipped).toBe("switch_off");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("makes no request when nothing is in play", async () => {
    const m = memoryStore({ fixtures: [fx({ kickoff_at: "2026-12-13T20:00:00Z" })] });
    const fetch = vi.fn(okFetch);
    const r = await runLiveScorePoll({ store: m.store, now, fetch, espnFeedsFor: feedsFor });
    expect(r.skipped).toBe("no_fixtures_in_play");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("makes one ESPN call for a league and stores the score with its source", async () => {
    const m = memoryStore({
      fixtures: [fx({ id: "a" }), fx({ id: "b", home: "Spurs", away: "Everton" })],
    });
    const fetch = vi.fn(okFetch);
    const r = await runLiveScorePoll({ store: m.store, now, fetch, espnFeedsFor: feedsFor });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(r.espnCalls).toBe(1);
    expect(m.written).toMatchObject([
      { fixture_id: "a", home_score: 1, away_score: 0, source: "espn", minute: "67'" },
    ]);
    expect(m.health["espn"]).toMatchObject({ ok: true, calls: 1 });
  });
  it("raises the stale alert when ESPN keeps failing during a live match, and writes no score", async () => {
    const alert = vi.fn(async () => undefined);
    const m = memoryStore({ lastOk: "2026-12-13T15:10:00Z" });
    const r = await runLiveScorePoll({
      store: m.store,
      now,
      fetch: async () => ({ ok: false, status: 503, json: async () => ({}) }),
      espnFeedsFor: feedsFor,
      alert,
    });
    expect(r.stale.espn).toBe(true);
    expect(m.written).toEqual([]);
    expect(alert).toHaveBeenCalledWith({ espn: true }, { fixturesInPlay: 1 });
    expect(m.health["espn"]).toMatchObject({ ok: false });
  });
});

describe("one shared disclaimer on every surface", () => {
  const src = (p: string) => readFileSync(join(import.meta.dirname, "..", "..", p), "utf8");
  it("keeps the wording in one place (the locale files), rendered only by LiveScoreInfoTip", () => {
    const comp = src("components/live-score.tsx");
    expect(comp).toContain('t("liveScore.disclaimer")');
    for (const f of [
      "components/match/kickoff-pill.tsx",
      "components/pick-card.tsx",
      "routes/index.tsx",
      "routes/live-scores.tsx",
    ]) {
      expect(src(f)).not.toMatch(/third-party feeds/);
    }
    const en = JSON.parse(src("locales/en-ZA/common.json")).liveScore.disclaimer as string;
    expect(en).toBe(
      "Live scores come from third-party feeds and may be delayed or corrected during a match. They are not the official result. Picks are only graded once the final result has been verified.",
    );
  });
  it("every surface goes through the shared components", () => {
    expect(src("components/match/kickoff-pill.tsx")).toContain("LiveScoreBadge");
    for (const f of [
      "components/match/live-match-card.tsx",
      "components/match/analytics-drawer.tsx",
      "routes/fixtures.tsx",
    ]) {
      expect(src(f)).toMatch(/<KickoffPill[^>]*fixtureId=/);
    }
    // Cards and the match room draw the score large; the "live, unofficial" label sits next to it.
    for (const f of [
      "components/match/live-match-card.tsx",
      "components/match/match-scoreboard.tsx",
    ])
      expect(src(f)).toContain("<LiveScoreLabel");
    expect(src("routes/match.$fixtureId.tsx")).toContain("<MatchScoreboard");
    expect(src("components/pick-card.tsx")).toContain("<LivePickLine");
    expect(src("routes/index.tsx")).toContain("<LiveNowStrip");
    expect(src("routes/live-scores.tsx")).toContain("<LiveScoreLabel");
    // Discover renders its fixtures through LiveMatchCard, which uses the pill above.
    expect(src("routes/discover.tsx")).toContain("<LiveMatchCard");
  });
  it("a live score never says won or lost, and never reads picks", () => {
    const comp =
      src("components/live-score.tsx") +
      src("lib/live-scores/client.ts") +
      src("lib/live-scores/poller.ts");
    const code = comp.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/\b(won|lost)\b/i);
    expect(code).not.toMatch(/predictions|settle/i);
  });
  it("the only picks read are the member's own, never written, and kept out of the live-score code", () => {
    const code = src("lib/match/my-picks.ts").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(code).toContain('.eq("user_id", userId)');
    expect(code).not.toMatch(/\.(insert|update|upsert|delete)\(/);
  });
});
