import { describe, expect, it, vi } from "vitest";

import { OddsProviderRegistry } from "./provider";
import type { OddsFixtureRef, OddsProvider } from "./types";

function provider(
  key: string,
  sourceKind: OddsProvider["sourceKind"],
  supports: (competition: string) => boolean,
  getQuotes = vi.fn(async () => []),
): OddsProvider {
  return {
    key,
    displayName: key,
    sourceKind,
    supportsCompetition: supports,
    getQuotes,
  };
}

const fixture = (fixtureId: string, competition: string): OddsFixtureRef => ({
  fixtureId,
  sport: "soccer",
  competition,
  home: "Home FC",
  away: "Away FC",
  kickoffAt: "2026-12-21T18:00:00Z",
});

describe("OddsProviderRegistry", () => {
  it("routes each fixture only to providers that support its competition", async () => {
    const registry = new OddsProviderRegistry();
    const polymarket = provider(
      "polymarket",
      "prediction_market",
      (competition) => competition === "Premier League",
    );
    const bookmaker = provider(
      "licensed-bookmaker",
      "bookmaker",
      (competition) => competition === "Betway Premiership",
    );

    registry.register(polymarket);
    registry.register(bookmaker);

    await registry.quotesForFixtures([
      fixture("epl-1", "Premier League"),
      fixture("psl-1", "Betway Premiership"),
    ]);

    expect(polymarket.getQuotes).toHaveBeenCalledWith([fixture("epl-1", "Premier League")]);
    expect(bookmaker.getQuotes).toHaveBeenCalledWith([fixture("psl-1", "Betway Premiership")]);
  });

  it("rejects duplicate provider keys", () => {
    const registry = new OddsProviderRegistry();
    registry.register(provider("polymarket", "prediction_market", () => true));

    expect(() =>
      registry.register(provider("polymarket", "prediction_market", () => true)),
    ).toThrow("Odds provider already registered: polymarket");
  });

  it("keeps prediction-market and bookmaker provenance explicit", () => {
    const registry = new OddsProviderRegistry();
    registry.register(provider("polymarket", "prediction_market", () => true));
    registry.register(provider("bookmaker", "bookmaker", () => true));

    expect(registry.forCompetition("Premier League").map((item) => item.sourceKind)).toEqual([
      "prediction_market",
      "bookmaker",
    ]);
  });
});
