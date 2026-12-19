import { describe, expect, it } from "vitest";

import { coveredSoccerCompetitions } from "@/lib/sports/coverage";

import {
  leagueLogoPath,
  pickTournament,
  SOFASCORE_TOURNAMENTS,
  tournamentImageUrls,
  tournamentLinks,
} from "./league-logos";

describe("league logos", () => {
  it("has a SofaScore tournament for every covered competition", () => {
    const missing = coveredSoccerCompetitions()
      .map((c) => c.key)
      .filter((k) => k !== "bafana-friendlies" && !SOFASCORE_TOURNAMENTS[k]);
    expect(missing).toEqual([]);
  });

  it("reads tournament links from hit addresses and excerpts, in both URL forms", () => {
    const links = tournamentLinks([
      { url: "https://www.sofascore.com/tournament/football/turkey/super-lig/52" },
      {
        url: "https://www.sofascore.com/football/match/a-b/xyz",
        excerpt:
          "[Premiership](https://sofascore.com/football/tournament/scotland/premiership/36#id:1)",
      },
    ]);
    expect(links.map((l) => l.id)).toEqual([52, 36]);
  });

  it("picks the tournament whose slug matches the competition name", () => {
    const hits = [
      { url: "https://www.sofascore.com/football/tournament/scotland/championship/206" },
      { url: "https://www.sofascore.com/football/tournament/scotland/premiership/36" },
      { url: "https://www.sofascore.com/en-us/football/tournament/scotland/premiership/36" },
    ];
    expect(pickTournament(hits, "Scottish Premiership")).toEqual({
      id: 36,
      page: "https://www.sofascore.com/football/tournament/scotland/premiership/36",
    });
    expect(pickTournament(hits, "Coppa Italia")).toBeNull();
  });

  it("builds image addresses and storage paths", () => {
    expect(tournamentImageUrls(358)[0]).toBe(
      "https://img.sofascore.com/api/v1/unique-tournament/358/image",
    );
    expect(leagueLogoPath("scottish-prem")).toBe("leagues/scottish-prem.png");
    expect(leagueLogoPath("../x")).toBe("leagues/x.png");
  });
});
