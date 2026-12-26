import { describe, expect, it, vi } from "vitest";

import {
  approvedBookmakerKeys,
  createCreditsLeft,
  createOddsApiFetch,
  CREDIT_RESERVE,
  pricesFromEvent,
  websiteOddsDomains,
  runOddsApiSync,
  type OddsApiDeps,
  type OddsApiEvent,
} from "./odds-api";

const now = new Date("2026-12-19T05:15:00.000Z");
const fixture = {
  id: "fx-1",
  competition: "Premier League",
  home: "Liverpool",
  away: "Arsenal",
  kickoffAt: "2026-12-20T15:00:00.000Z",
};
const event: OddsApiEvent = {
  id: "ev1",
  sport_key: "soccer_epl",
  commence_time: "2026-12-20T15:00:00Z",
  home_team: "Liverpool",
  away_team: "Arsenal",
  bookmakers: [
    {
      key: "onexbet",
      title: "1xBet",
      markets: [
        {
          key: "h2h",
          outcomes: [
            { name: "Liverpool", price: 2.1 },
            { name: "Arsenal", price: 3.4 },
            { name: "Draw", price: 3.5 },
          ],
        },
        {
          key: "totals",
          outcomes: [
            { name: "Over", price: 1.8, point: 2.5 },
            { name: "Under", price: 2.0, point: 2.5 },
            { name: "Over", price: 1.3, point: 1.5 },
          ],
        },
      ],
    },
    {
      key: "pinnacle",
      title: "Pinnacle",
      markets: [
        {
          key: "h2h",
          outcomes: [
            { name: "Liverpool", price: 2.2 },
            { name: "Arsenal", price: 3.3 },
            { name: "Draw", price: 3.6 },
          ],
        },
      ],
    },
  ],
};

function deps(allowed: string[], remaining: number | null = 450) {
  const inserted: unknown[] = [];
  const fetchOdds = vi.fn(async () => ({ events: [event], remaining }));
  const d: OddsApiDeps = {
    fetchOdds,
    creditsLeft: vi.fn(async () => remaining),
    claim: vi.fn(async () => true),
    upcoming: async () => [fixture],
    statuses: async () => [],
    authorizedDomains: async () => allowed,
    insert: async (rows) => {
      inserted.push(...rows);
      return rows.length;
    },
    record: async () => {},
    now: () => now,
  };
  return { d, fetchOdds, inserted };
}

describe("approvedBookmakerKeys", () => {
  it("asks only for bookmakers the register approves", () => {
    expect(approvedBookmakerKeys([])).toEqual([]);
    expect(approvedBookmakerKeys(["hollywoodbets.net"])).toEqual([]);
    expect(approvedBookmakerKeys(["1xbet.com"])).toEqual(["onexbet"]);
  });
});

describe("pricesFromEvent", () => {
  it("keeps complete 1X2 and the 2.5 totals line for the approved bookmaker only", () => {
    const rows = pricesFromEvent(event, [fixture], ["onexbet"]);
    expect(rows.map((r) => `${r.market}:${r.selection}:${r.price}:${r.sourceDomain}`)).toEqual([
      "1X2:home:2.1:1xbet.com",
      "1X2:draw:3.5:1xbet.com",
      "1X2:away:3.4:1xbet.com",
      "OU25:over:1.8:1xbet.com",
      "OU25:under:2:1xbet.com",
    ]);
  });

  it("skips events whose kick-off or teams do not match a fixture", () => {
    expect(
      pricesFromEvent({ ...event, commence_time: "2026-12-21T15:00:00Z" }, [fixture], ["onexbet"]),
    ).toEqual([]);
    expect(pricesFromEvent({ ...event, home_team: "Chelsea" }, [fixture], ["onexbet"])).toEqual([]);
  });

  it("drops a market with an implausible margin", () => {
    const bad = structuredClone(event);
    bad.bookmakers[0]!.markets[0]!.outcomes = [
      { name: "Liverpool", price: 5 },
      { name: "Arsenal", price: 5 },
      { name: "Draw", price: 5 },
    ];
    expect(pricesFromEvent(bad, [fixture], ["onexbet"]).some((r) => r.market === "1X2")).toBe(
      false,
    );
  });
});

describe("runOddsApiSync", () => {
  it("spends no credits when no bookmaker is approved", async () => {
    const { d, fetchOdds } = deps([]);
    const report = await runOddsApiSync(d);
    expect(report.disabled).toBe("no_odds_api_bookmaker_approved_in_register");
    expect(fetchOdds).not.toHaveBeenCalled();
  });

  it("stores prices for an approved bookmaker", async () => {
    const { d, fetchOdds, inserted } = deps(["1xbet.com"]);
    const report = await runOddsApiSync(d);
    expect(fetchOdds).toHaveBeenCalledWith("soccer_epl", ["onexbet"]);
    expect(inserted).toHaveLength(5);
    expect(report.competitions[0]).toMatchObject({ ok: true, stored: 5 });
  });
});

describe("staying inside the free plan", () => {
  const two = async () => [fixture, { ...fixture, id: "fx-2", competition: "La Liga" }];

  it("reads nothing when the provider doesn't say how many credits are left", async () => {
    const { d, fetchOdds } = deps(["1xbet.com"], null);
    const report = await runOddsApiSync(d);
    expect(fetchOdds).not.toHaveBeenCalled();
    expect(report.stopped).toBe("credits_unknown");
  });

  it("reads nothing at the reserve, and one credit above it reads", async () => {
    const at = deps(["1xbet.com"], CREDIT_RESERVE);
    expect((await runOddsApiSync(at.d)).stopped).toBe("credit_reserve");
    expect(at.fetchOdds).not.toHaveBeenCalled();
    const above = deps(["1xbet.com"], CREDIT_RESERVE + 1);
    await runOddsApiSync(above.d);
    expect(above.fetchOdds).toHaveBeenCalledTimes(1);
  });

  it("stops mid-run when a read takes the account to the reserve", async () => {
    const { d, fetchOdds } = deps(["1xbet.com"], CREDIT_RESERVE);
    d.creditsLeft = async () => CREDIT_RESERVE + 1;
    d.upcoming = two;
    expect((await runOddsApiSync(d)).stopped).toBe("credit_reserve");
    expect(fetchOdds).toHaveBeenCalledTimes(1);
  });

  it("claims every read first and stops at the daily limit", async () => {
    const { d, fetchOdds } = deps(["1xbet.com"]);
    d.upcoming = two;
    let left = 1;
    d.claim = vi.fn(async () => left-- > 0);
    expect((await runOddsApiSync(d)).stopped).toBe("daily_limit");
    expect(d.claim).toHaveBeenCalledTimes(2);
    expect(fetchOdds).toHaveBeenCalledTimes(1);
  });

  it("makes no read when the claim can't be checked", async () => {
    const { d, fetchOdds } = deps(["1xbet.com"]);
    d.claim = async () => {
      throw new Error("odds_api_claim: down");
    };
    await expect(runOddsApiSync(d)).rejects.toThrow("odds_api_claim");
    expect(fetchOdds).not.toHaveBeenCalled();
  });

  it("skips a league with no match in the next 36 hours", async () => {
    const { d, fetchOdds } = deps(["1xbet.com"]);
    d.upcoming = async () => [{ ...fixture, kickoffAt: "2026-12-21T15:00:00.000Z" }];
    await runOddsApiSync(d);
    expect(fetchOdds).not.toHaveBeenCalled();
    expect(d.creditsLeft).not.toHaveBeenCalled();
  });
});

describe("createCreditsLeft", () => {
  it("asks the free list of sports and never puts the key in the address", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("[]", { headers: { "x-requests-remaining": "490" } }),
    );
    expect(await createCreditsLeft("k", fetchImpl as unknown as typeof fetch)()).toBe(490);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      URL,
      { headers: Record<string, string> },
    ];
    expect(String(url)).toBe("https://api.the-odds-api.com/v4/sports");
    expect(init.headers["x-api-key"]).toBe("k");
  });

  it("says it doesn't know when the header is missing", async () => {
    const fetchImpl = async () => new Response("[]");
    expect(await createCreditsLeft("k", fetchImpl as unknown as typeof fetch)()).toBeNull();
  });
});

describe("createOddsApiFetch", () => {
  it("requests only the decimal match result (one credit) for the given bookmakers and reads remaining credits", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify([event]), {
          status: 200,
          headers: { "x-requests-remaining": "321" },
        }),
    );
    const out = await createOddsApiFetch("k", fetchImpl as unknown as typeof fetch)("soccer_epl", [
      "onexbet",
    ]);
    const url = new URL(String((fetchImpl.mock.calls[0] as unknown[])[0]));
    expect(url.pathname).toBe("/v4/sports/soccer_epl/odds");
    expect(url.searchParams.get("bookmakers")).toBe("onexbet");
    expect(url.searchParams.get("markets")).toBe("h2h");
    expect(url.searchParams.has("apiKey")).toBe(false);
    const init = (fetchImpl.mock.calls[0] as unknown[])[1] as { headers: Record<string, string> };
    expect(init.headers["x-api-key"]).toBe("k");
    expect(out.remaining).toBe(321);
    expect(out.events).toHaveLength(1);
  });
});

describe("websiteOddsDomains", () => {
  it("keeps Odds API bookmakers away from the website job", () => {
    expect(websiteOddsDomains(["hollywoodbets.net", "1xbet.com", "www.1xbet.com"])).toEqual([
      "hollywoodbets.net",
    ]);
  });
});
