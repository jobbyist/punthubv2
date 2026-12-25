import { describe, expect, it } from "vitest";

import { isPolymarketCompetitionEligible } from "./competition";
import { matchGammaEventToFixture, parseGammaMarkets, type GammaEvent } from "./polymarket";

describe("Polymarket competition allowlist", () => {
  it("allows the requested major football competitions", () => {
    for (const competition of [
      "epl",
      "Premier League",
      "La Liga",
      "Saudi Pro League",
      "Eredivisie",
      "Scottish Premiership",
      "Serie A",
      "UEFA Conference League",
      "UEFA Champions League",
      "EFL Championship",
      "EFL League One",
      "EFL League Two",
      "Ligue 1",
      "Liga Portugal",
      "AFCON",
      "CAF Champions League",
      "CAF Confederation Cup",
    ]) {
      expect(isPolymarketCompetitionEligible(competition), competition).toBe(true);
    }
  });

  it("fails closed for PSL and non-allowlisted competitions", () => {
    for (const competition of [
      "psl",
      "Betway Premiership",
      "Betway-Premiership",
      "Premier Soccer League",
      "Premier-Soccer-League",
      "MTN8",
      "Carling Knockout",
      "United Rugby Championship",
      "",
    ]) {
      expect(isPolymarketCompetitionEligible(competition), competition).toBe(false);
    }
  });

  it("normalises accents and spacing without broad substring matching", () => {
    expect(isPolymarketCompetitionEligible("Süper Lig")).toBe(true);
    expect(isPolymarketCompetitionEligible("League One")).toBe(true);
    expect(isPolymarketCompetitionEligible("Not the Premier League")).toBe(false);
  });
});

describe("Polymarket fixture matching", () => {
  it("matches provider aliases and parses all three 1X2 selections", () => {
    const fixture = {
      id: "fixture-1",
      sport: "soccer",
      competition: "Premier League",
      home: "Man Utd",
      away: "Nott'm Forest",
      kickoffAt: "2026-12-27T16:30:00.000Z",
    };
    const event: GammaEvent = {
      id: "event-1",
      slug: "man-utd-nottingham-forest",
      title: "Manchester United FC vs. Nottingham Forest FC",
      parentEventId: null,
      startsAt: "2026-12-27T16:30:00.000Z",
      active: true,
      closed: false,
      archived: false,
      updatedAt: null,
      raw: {
        teams: [
          { name: "Manchester United FC", alias: "Man Utd", abbreviation: "mun" },
          { name: "Nottingham Forest FC", alias: "Forest", abbreviation: "not" },
        ],
      },
      markets: [
        {
          id: "m-home",
          conditionId: "c-home",
          question: "Will Manchester United FC win on 2026-12-27?",
          outcomes: ["Yes", "No"],
          version: "v2",
          positionIds: ["h-yes", "h-no"],
          active: true,
          acceptingOrders: true,
          enableOrderBook: true,
        },
        {
          id: "m-draw",
          conditionId: "c-draw",
          question: "Will Manchester United FC vs. Nottingham Forest FC end in a draw?",
          outcomes: ["Yes", "No"],
          version: "v2",
          positionIds: ["d-yes", "d-no"],
          active: true,
          acceptingOrders: true,
          enableOrderBook: true,
        },
        {
          id: "m-away",
          conditionId: "c-away",
          question: "Will Nottingham Forest FC win on 2026-12-27?",
          outcomes: ["Yes", "No"],
          version: "v2",
          positionIds: ["a-yes", "a-no"],
          active: true,
          acceptingOrders: true,
          enableOrderBook: true,
        },
      ],
    };
    expect(matchGammaEventToFixture(event, [fixture])?.fixture.id).toBe(fixture.id);
    expect(parseGammaMarkets(event, fixture).map((market) => market.selectionKey)).toEqual([
      "home",
      "draw",
      "away",
    ]);
  });
});
