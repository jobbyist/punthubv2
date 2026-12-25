import { describe, expect, it, vi } from "vitest";

import {
  createMarketWebSocketSubscription,
  discoverGammaEvents,
  fetchClobOrderBooks,
  matchGammaEventToFixture,
  normaliseOrderBook,
  parseGammaEvent,
  parseGammaMarkets,
  parseOrderBook,
  nextWebSocketReconnectDelay,
} from "./polymarket";

const fixture = {
  id: "fixture-1",
  sport: "soccer",
  competition: "epl",
  home: "Arsenal",
  away: "Chelsea",
  kickoffAt: "2026-12-21T17:30:00.000Z",
};

const gammaEvent = (markets: Record<string, unknown>[] = []) => ({
  id: "event-1",
  slug: "arsenal-chelsea",
  title: "Arsenal vs Chelsea",
  gameStartTime: "2026-12-21T17:30:00Z",
  active: true,
  closed: false,
  archived: false,
  markets,
});

describe("Polymarket Gamma and CLOB adapter", () => {
  it("parses a Gamma event with embedded markets", () => {
    const parsed = parseGammaEvent(gammaEvent());
    expect(parsed?.title).toBe("Arsenal vs Chelsea");
    expect(parsed?.startsAt).toBe("2026-12-21T17:30:00.000Z");
  });

  it("parses Gamma event markets when the API returns JSON-encoded market arrays", () => {
    const parsed = parseGammaEvent({
      ...gammaEvent(),
      markets: JSON.stringify([
        {
          id: "market-json",
          conditionId: "condition-json",
          gameStartTime: "2026-12-21T17:30:00Z",
          question: "Will Arsenal win?",
          version: 1,
          outcomes: '["Yes","No"]',
          clobTokenIds: '["yes-json","no-json"]',
        },
      ]),
    })!;
    expect(parsed.markets).toHaveLength(1);
    expect(parsed.startsAt).toBe("2026-12-21T17:30:00.000Z");
    expect(parseGammaMarkets(parsed, fixture)[0]?.outcomes[0]?.assetId).toBe("yes-json");
  });

  it("retains Gamma parent identity and excludes child event collections", () => {
    const child = parseGammaEvent({ ...gammaEvent(), parentEventId: 1593243 })!;
    expect(child.parentEventId).toBe("1593243");
    expect(matchGammaEventToFixture(child, [fixture])).toBeNull();
  });

  it("excludes half-time result markets from full-time match-result signals", () => {
    const event = parseGammaEvent(
      gammaEvent([
        {
          id: "halftime-draw",
          conditionId: "halftime-condition",
          question: "Arsenal vs Chelsea: Draw at halftime?",
          version: 2,
          outcomes: '["Yes","No"]',
          positionIds: '["yes-position","no-position"]',
        },
      ]),
    )!;
    expect(parseGammaMarkets(event, fixture)).toHaveLength(0);
  });

  it("matches only a unique soccer fixture and rejects PSL", () => {
    const event = parseGammaEvent(gammaEvent())!;
    expect(matchGammaEventToFixture(event, [fixture])?.fixture.id).toBe("fixture-1");
    expect(
      matchGammaEventToFixture(event, [{ ...fixture, competition: "Ligue 1" }])?.competitionKey,
    ).toBe("ligue1");
    expect(
      matchGammaEventToFixture(event, [{ ...fixture, competition: "Betway Premiership" }]),
    ).toBeNull();
    expect(matchGammaEventToFixture(event, [fixture, { ...fixture, id: "fixture-2" }])).toBeNull();
  });

  it("maps a v1 YES/NO match-result market using token IDs", () => {
    const event = parseGammaEvent(
      gammaEvent([
        {
          id: "market-1",
          conditionId: "condition-1",
          question: "Will Arsenal win?",
          version: 1,
          outcomes: '["Yes","No"]',
          clobTokenIds: '["yes-token","no-token"]',
          active: true,
          acceptingOrders: true,
          enableOrderBook: true,
        },
      ]),
    )!;
    const [market] = parseGammaMarkets(event, fixture);
    expect(market?.selectionKey).toBe("home");
    expect(market?.outcomes[0]?.assetId).toBe("yes-token");
    expect(market?.outcomes[0]?.assetIdKind).toBe("token_id");
  });

  it("infers a missing market version only when one asset-ID family is present", () => {
    const event = parseGammaEvent(
      gammaEvent([
        {
          id: "market-v1-no-version",
          conditionId: "condition-v1",
          question: "Will Arsenal win?",
          outcomes: '["Yes","No"]',
          clobTokenIds: '["yes-v1","no-v1"]',
        },
        {
          id: "market-v2-no-version",
          conditionId: "condition-v2",
          question: "Will Chelsea win?",
          outcomes: '["Yes","No"]',
          positionIds: '["yes-v2","no-v2"]',
        },
        {
          id: "market-ambiguous",
          conditionId: "condition-ambiguous",
          question: "Will Arsenal win?",
          outcomes: '["Yes","No"]',
          clobTokenIds: '["yes","no"]',
          positionIds: '["yes-position","no-position"]',
        },
      ]),
    )!;
    const parsed = parseGammaMarkets(event, fixture);
    expect(parsed.map((market) => market.marketVersion)).toEqual(["v1", "v2"]);
    expect(parsed[1]?.outcomes[0]?.assetIdKind).toBe("position_id");
  });

  it("maps v2 markets using position IDs rather than inferring from populated token IDs", () => {
    const event = parseGammaEvent(
      gammaEvent([
        {
          id: "market-2",
          conditionId: "condition-2",
          question: "Will Chelsea win?",
          version: 2,
          outcomes: ["Yes", "No"],
          clobTokenIds: ["legacy-yes", "legacy-no"],
          positionIds: ["position-yes", "position-no"],
          active: true,
          acceptingOrders: true,
        },
      ]),
    )!;
    const [market] = parseGammaMarkets(event, fixture);
    expect(market?.marketVersion).toBe("v2");
    expect(market?.outcomes[0]?.assetId).toBe("position-yes");
    expect(market?.outcomes[0]?.assetIdKind).toBe("position_id");
  });

  it("rejects unsupported versions and non-binary or reversed outcomes", () => {
    const event = parseGammaEvent(
      gammaEvent([
        {
          id: "bad-1",
          conditionId: "c1",
          question: "Will Arsenal win?",
          version: 3,
          outcomes: ["Yes", "No"],
          clobTokenIds: ["a", "b"],
        },
        {
          id: "bad-2",
          conditionId: "c2",
          question: "Will Arsenal win?",
          version: 1,
          outcomes: ["No", "Yes"],
          clobTokenIds: ["a", "b"],
        },
      ]),
    )!;
    expect(parseGammaMarkets(event, fixture)).toHaveLength(0);
  });

  it("normalises the best bid/ask and preserves a valid midpoint", () => {
    const parsed = parseOrderBook({
      market: "condition-1",
      asset_id: "yes-token",
      timestamp: "1797874200",
      hash: "book-hash",
      bids: [
        { price: "0.49", size: "10" },
        { price: "0.51", size: "2" },
      ],
      asks: [
        { price: "0.55", size: "8" },
        { price: "0.53", size: "4" },
      ],
      last_trade_price: "0.52",
    })!;
    const book = normaliseOrderBook(parsed);
    expect(book.bestBidPrice).toBe(0.51);
    expect(book.bestAskPrice).toBe(0.53);
    expect(book.midpointPrice).toBe(0.52);
    expect(book.spread).toBe(0.02);
  });

  it("classifies explicit over/under goal lines without confusing decimal points", () => {
    const event = parseGammaEvent(
      gammaEvent([
        {
          id: "over-1",
          conditionId: "over-condition",
          question: "Will this match have over 2.5 goals?",
          version: 1,
          outcomes: '["Yes","No"]',
          clobTokenIds: '["over-yes","over-no"]',
        },
        {
          id: "under-1",
          conditionId: "under-condition",
          question: "Will this match have under 3.5 goals?",
          version: 1,
          outcomes: '["Yes","No"]',
          clobTokenIds: '["under-yes","under-no"]',
        },
      ]),
    )!;
    expect(parseGammaMarkets(event, fixture).map((market) => market.selectionKey)).toEqual([
      "over_2_5",
      "under_3_5",
    ]);
  });

  it("uses the public CLOB batch endpoint for multiple assets", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual([{ token_id: "a" }, { token_id: "b" }]);
      return new Response(
        JSON.stringify([
          { market: "m1", asset_id: "a", timestamp: "1797874200", bids: [], asks: [] },
          { market: "m2", asset_id: "b", timestamp: "1797874200", bids: [], asks: [] },
        ]),
        { status: 200 },
      );
    });
    const books = await fetchClobOrderBooks(["a", "b", "a"], fetcher as typeof fetch);
    expect(books.map((book) => book.assetId)).toEqual(["a", "b"]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("keeps crossed or one-sided books without inventing a midpoint", () => {
    const crossed = parseOrderBook({
      market: "condition-1",
      asset_id: "a",
      timestamp: "1797874200",
      bids: [{ price: "0.60", size: "1" }],
      asks: [{ price: "0.50", size: "1" }],
    })!;
    expect(normaliseOrderBook(crossed).midpointPrice).toBeNull();
    const oneSided = parseOrderBook({
      market: "condition-1",
      asset_id: "a",
      timestamp: "1797874200",
      bids: [{ price: "0.60", size: "1" }],
      asks: [],
    })!;
    expect(normaliseOrderBook(oneSided).midpointPrice).toBeNull();
  });

  it("paginates Gamma event discovery with bounded page count", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      const offset = Number(url.searchParams.get("offset"));
      expect(url.searchParams.get("tag_slug")).toBe("soccer");
      expect(url.searchParams.has("start_date_min")).toBe(false);
      expect(url.searchParams.has("end_date_max")).toBe(false);
      return new Response(JSON.stringify(offset === 0 ? [gammaEvent()] : []), { status: 200 });
    });
    const events = await discoverGammaEvents({
      from: new Date("2026-12-20T00:00:00Z"),
      to: new Date("2026-12-25T00:00:00Z"),
      fetcher: fetcher as typeof fetch,
      maxPages: 3,
    });
    expect(events).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("queries confirmed Gamma series IDs as root-level event feeds", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      expect(url.searchParams.get("series_id")).toBe("10188");
      expect(url.searchParams.get("top_level")).toBe("true");
      expect(url.searchParams.has("tag_slug")).toBe(false);
      return new Response(JSON.stringify([gammaEvent()]), { status: 200 });
    });
    const events = await discoverGammaEvents({
      from: new Date("2026-12-20T00:00:00Z"),
      to: new Date("2026-12-25T00:00:00Z"),
      fetcher: fetcher as typeof fetch,
      maxPages: 25,
      seriesIds: ["10188"],
    });
    expect(events).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("creates deduplicated WebSocket subscriptions and exponential reconnect delays", () => {
    expect(JSON.parse(createMarketWebSocketSubscription(["a", "b", "a"]))).toEqual({
      assets_ids: ["a", "b"],
      type: "market",
    });
    expect(nextWebSocketReconnectDelay(0)).toBe(1_000);
    expect(nextWebSocketReconnectDelay(5)).toBe(30_000);
    expect(nextWebSocketReconnectDelay(99)).toBe(30_000);
  });
});

describe("coverage fixes (23 Dec 2026)", () => {
  const fixture = {
    id: "f1",
    sport: "soccer",
    competition: "Belgian Pro League",
    home: "OH Leuven",
    away: "KVC Westerlo",
    kickoffAt: "2026-12-26T16:15:00Z",
  };
  const market = (over: Record<string, unknown>) => ({
    id: "m1",
    conditionId: "c1",
    question: "O/U 2.5",
    clobTokenIds: '["1","2"]',
    outcomes: '["Over","Under"]',
    active: true,
    acceptingOrders: true,
    enableOrderBook: true,
    gameStartTime: "2026-12-26T16:15:00Z",
    ...over,
  });

  it("matches clubs spelled differently, and never Club Brugge with Cercle Brugge", () => {
    const event = parseGammaEvent({
      id: "1",
      title: "Oud-Heverlee Leuven vs. KVC Westerlo",
      markets: [market({})],
    })!;
    expect(matchGammaEventToFixture(event, [fixture])?.fixture.id).toBe("f1");
    const club = parseGammaEvent({
      id: "2",
      title: "Club Brugge vs. Royal Charleroi SC",
      markets: [market({})],
    })!;
    expect(
      matchGammaEventToFixture(club, [
        { ...fixture, home: "Cercle Brugge KSV", away: "Sporting Charleroi" },
      ]),
    ).toBeNull();
  });

  it("reads only the 2.5 line and both teams to score from a companion event", () => {
    const event = parseGammaEvent({
      id: "3",
      parentEventId: 1,
      title: "Oud-Heverlee Leuven vs. KVC Westerlo - More Markets",
      markets: [
        market({ sportsMarketType: "totals", line: 2.5 }),
        market({ id: "m2", conditionId: "c2", sportsMarketType: "totals", line: 3.5 }),
        market({
          id: "m3",
          conditionId: "c3",
          sportsMarketType: "both_teams_to_score",
          outcomes: '["Yes","No"]',
        }),
        market({ id: "m4", conditionId: "c4", sportsMarketType: "first_half_totals", line: 2.5 }),
      ],
    })!;
    expect(parseGammaMarkets(event, fixture).map((m) => m.selectionKey)).toEqual([
      "over_2_5",
      "btts",
    ]);
  });
});
