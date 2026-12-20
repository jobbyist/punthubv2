import { describe, expect, it } from "vitest";

import { isPolymarketCompetitionEligible } from "./competition";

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
