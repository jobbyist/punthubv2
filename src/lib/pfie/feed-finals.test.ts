import { describe, expect, it } from "vitest";

import { espnFinalObservations, espnNotPlayed } from "./espn";
import { createPfieProvider } from "./provider";
import type { KnownFixture, PfieSource, PfieStore } from "./types";
import type { LlmProvider, SearchProvider } from "@/lib/content/types";

const NOW = new Date("2026-12-18T21:31:00Z");

const BOARD: PfieSource = {
  index: 0,
  url: "https://site.api.espn.com/apis/site/v2/sports/soccer/ger.1/scoreboard?dates=20261218",
  domain: "espn.com",
  tier: "trusted",
  via: "api",
  text: [
    "# ESPN scoreboard. Kick-off times are UTC.",
    "Kick-off | Match | Status",
    "2026-12-18 19:30 UTC | Bayern Munich 2-0 Werder Bremen | Full time (FT)",
    "2026-12-19 14:30 UTC | Bayer Leverkusen vs Eintracht Frankfurt | Scheduled, not started",
  ].join("\n"),
};

const KNOWN: KnownFixture[] = [
  {
    providerRef: "bundesliga:2026:bayern-munich:werder-bremen",
    home: "Bayern München",
    away: "Werder Bremen",
    kickoffAt: "2026-12-18T19:30:00.000Z",
    status: "scheduled",
  },
  {
    providerRef: "bundesliga:2026:bayer-leverkusen:eintracht-frankfurt",
    home: "Bayer 04 Leverkusen",
    away: "Eintracht Frankfurt",
    kickoffAt: "2026-12-19T14:30:00.000Z",
    status: "scheduled",
  },
];

function memory(known: KnownFixture[]) {
  const runs: { ok: boolean; kind: string; model?: string }[] = [];
  const store: PfieStore & { runs: typeof runs } = {
    runs,
    async knownFixtures() {
      return known;
    },
    async lastRunAt() {
      return null;
    },
    async recordRun(run: { ok: boolean; kind: string; model?: string }) {
      runs.push({ ok: run.ok, kind: run.kind, ...(run.model ? { model: run.model } : {}) });
    },
    async countUsage() {},
    async usageToday() {
      return {};
    },
  } as unknown as PfieStore & { runs: typeof runs };
  return store;
}

const searchCalls: string[] = [];
const search: SearchProvider = {
  name: "parallel",
  async search() {
    searchCalls.push("search");
    return [];
  },
};
const llm: LlmProvider = {
  name: "parallel-responses",
  async generate(model) {
    searchCalls.push("model");
    return { model, text: "{}" };
  },
};

describe("ESPN feed finals", () => {
  it("parses only full-time lines, each quoting its own line", () => {
    const obs = espnFinalObservations({ ...BOARD, index: 1 });
    expect(obs).toHaveLength(1);
    expect(obs[0]).toMatchObject({
      home: "Bayern Munich",
      away: "Werder Bremen",
      date: "2026-12-18",
      time: "19:30",
      tz: "UTC",
      status: "finished",
      homeScore: 2,
      awayScore: 0,
      quote: "2026-12-18 19:30 UTC | Bayern Munich 2-0 Werder Bremen | Full time (FT)",
    });
  });

  it("settles a final from the scoreboard alone, with no search or model call, and records the run", async () => {
    searchCalls.length = 0;
    const store = memory(KNOWN);
    const provider = createPfieProvider({
      search,
      extract: null,
      llm,
      store,
      now: () => NOW,
      scoreboard: async () => BOARD,
    });
    const out = await provider.listFeedFinals!(new Date("2026-12-18T19:30:00Z"), NOW, {
      only: ["bundesliga"],
    });
    expect(searchCalls).toEqual([]);
    expect(out.calls).toBe(0);
    expect(out.fixtures).toHaveLength(1);
    expect(out.fixtures[0]).toMatchObject({
      providerRef: "bundesliga:2026:bayern-munich:werder-bremen",
      status: "finished",
      homeScore: 2,
      awayScore: 0,
    });
    expect(store.runs).toEqual([{ ok: true, kind: "results", model: "espn-feed-final" }]);
  });

  const offBoard = {
    ...BOARD,
    text: BOARD.text.replace(
      "Bayern Munich 2-0 Werder Bremen | Full time (FT)",
      "Bayern Munich vs Werder Bremen | Postponed",
    ),
  };
  const offAt = async (now: string, known = KNOWN) => {
    const provider = createPfieProvider({
      search,
      extract: null,
      llm,
      store: memory(known),
      now: () => new Date(now),
      scoreboard: async () => offBoard,
    });
    return provider.listFeedFinals!(new Date("2026-12-18T19:30:00Z"), new Date(now), {
      only: ["bundesliga"],
    });
  };

  it("marks a match postponed from the scoreboard once it is three hours past kick-off", async () => {
    expect((await offAt("2026-12-18T21:00:00Z")).fixtures).toEqual([]);
    const out = await offAt("2026-12-18T22:31:00Z");
    expect(out.fixtures).toHaveLength(1);
    expect(out.fixtures[0]).toMatchObject({
      providerRef: "bundesliga:2026:bayern-munich:werder-bremen",
      kickoffAt: "2026-12-18T19:30:00.000Z",
      status: "postponed",
      homeScore: null,
    });
  });

  it("does not void a match replayed the next day because of yesterday's postponed line", async () => {
    const replay = KNOWN.map((k) => ({ ...k, kickoffAt: "2026-12-19T14:30:00.000Z" }));
    expect((await offAt("2026-12-19T18:00:00Z", replay)).fixtures).toEqual([]);
  });

  it("ignores a postponed line when the same board also prints a final", () => {
    const text = `${BOARD.text}\n2026-12-18 19:30 UTC | Bayern Munich vs Werder Bremen | Postponed`;
    expect(espnNotPlayed({ text })).toEqual([]);
    expect(espnNotPlayed(offBoard)).toHaveLength(1);
  });

  it("publishes nothing when the scoreboard has no final yet", async () => {
    const store = memory(KNOWN);
    const provider = createPfieProvider({
      search,
      extract: null,
      llm,
      store,
      now: () => NOW,
      scoreboard: async () => ({
        ...BOARD,
        text: BOARD.text.replace(
          "Bayern Munich 2-0 Werder Bremen | Full time (FT)",
          "Bayern Munich vs Werder Bremen | Status unclear",
        ),
      }),
    });
    const out = await provider.listFeedFinals!(new Date("2026-12-18T19:30:00Z"), NOW, {
      only: ["bundesliga"],
    });
    expect(out.fixtures).toEqual([]);
    expect(store.runs).toEqual([]);
  });
});
