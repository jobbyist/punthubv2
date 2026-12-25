import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { needsBackfill, verifyHistory } from "./history";
import { validateObservations } from "./extract";
import { tierOf } from "./provider";
import { displayTeamName, normaliseTeam, resolveTeam } from "./teams";
import {
  STANDINGS_COMPETITIONS,
  STANDINGS_LAUNCH_KEYS,
  STANDINGS_POST_LAUNCH_KEYS,
  chooseTable,
  chooseTables,
  independentSourceKey,
  parseStandings,
  describeStandingsParseFailure,
  parseStandingsMarkdown,
  extractStandingsTableDate,
  normaliseStandingsGroup,
  standingsRequest,
  standingsDisagreementHint,
  tableRegression,
  validateTables,
  type RawStandingRow,
  type StandingRow,
} from "./standings";
import { DEFAULT_PFIE_MODELS } from "@/lib/content/config";
import {
  retryDue,
  runTablesSync,
  seasonQueries,
  seasonWindows,
  standingsDue,
  buildCafGroupStandings,
  preferAuthoritativeSources,
  type CafGroupStageResult,
  cleanStandingsMarkdown,
  type SyncStatusRow,
} from "./tables";
import type { Observation, PfieSource, RawObservation } from "./types";

const teams = ["Alpha FC", "Bravo United", "Charlie City", "Delta Rovers"];
const page = (
  domain: string,
  tier: PfieSource["tier"],
  index: number,
  rows: string[],
): PfieSource => ({
  index,
  url: `https://${domain}/table`,
  domain,
  tier,
  text: rows.join("\n"),
  via: "extract",
});
// position, team, P W D L GF GA Pts
const data: [number, string, number, number, number, number, number, number, number][] = [
  [1, "Alpha FC", 10, 7, 2, 1, 20, 8, 23],
  [2, "Bravo United", 10, 6, 2, 2, 15, 9, 20],
  [3, "Charlie City", 10, 3, 3, 4, 11, 13, 12],
  [4, "Delta Rovers", 10, 0, 3, 7, 5, 21, 3],
];
const lines = data.map((d) => `${d[0]} ${d[1]} ${d.slice(2).join(" ")}`);
const raw = (source: number, tweak?: (r: RawStandingRow) => RawStandingRow): RawStandingRow[] =>
  data.map((d, i) => {
    const r: RawStandingRow = {
      source,
      position: d[0],
      team: d[1],
      played: d[2],
      won: d[3],
      drawn: d[4],
      lost: d[5],
      goalsFor: d[6],
      goalsAgainst: d[7],
      points: d[8],
      quote: lines[i]!,
    };
    return tweak ? tweak(r) : r;
  });

describe("PFIE deterministic Bundesliga standings parsing", () => {
  it("parses combined W-D-L and goals columns and resolves concatenated club labels", () => {
    const knownTeams = ["Borussia Dortmund", "Bayern Munich", "Sport-Club Freiburg", "RB Leipzig"];
    const text = [
      "# Standings",
      "2026-2027",
      "|  |  | Club |  | Sp | Siege-Unentschieden-NiederlagenS-U-N | T | +/- | Pkt |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "|  | 1 |  | BVBBorussia DortmundBorussia Dortmund | 11 | 7-3-1 | 18:9 | +9 | 24 |",
      "|  | 2 |  | FCBFC BayernFC Bayern München | 11 | 6-5-0 | 30:10 | +20 | 23 |",
      "|  | 3 |  | SCFSC FreiburgSport-Club Freiburg | 11 | 7-2-2 | 23:12 | +11 | 23 |",
      "|  | 4 |  | RBLRB LeipzigRB Leipzig | 11 | 7-1-3 | 34:16 | +18 | 22 |",
    ].join("\n");
    const parsed = parseStandingsMarkdown(text, 1, knownTeams);
    expect(parsed).toHaveLength(4);
    expect(parsed?.[0]).toMatchObject({
      position: 1,
      team: "Borussia Dortmund",
      played: 11,
      won: 7,
      drawn: 3,
      lost: 1,
      goalsFor: 18,
      goalsAgainst: 9,
      points: 24,
    });
    expect(parsed?.[1]?.team).toBe("Bayern Munich");
    expect(parsed?.[2]?.team).toBe("Sport-Club Freiburg");
    expect(parsed?.[3]?.team).toBe("RB Leipzig");
    const skySports = [
      "## German Bundesliga",
      "| Team | Pl | W | D | L | F | A | GD | Pts |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "| 1 | Borussia Dortmund | 11 | 7 | 3 | 1 | 18 | 9 | +9 | 24 |",
      "| 2 | Bayern Munich | 11 | 6 | 5 | 0 | 30 | 10 | +20 | 23 |",
      "| 3 | SC Freiburg | 11 | 7 | 2 | 2 | 23 | 12 | +11 | 23 |",
      "| 4 | RB Leipzig | 11 | 7 | 1 | 3 | 34 | 16 | +18 | 22 |",
    ].join("\n");
    const secondaryParsed = parseStandingsMarkdown(skySports, 2, knownTeams);
    expect(secondaryParsed).toHaveLength(4);
    expect(secondaryParsed?.[0]).toMatchObject({
      team: "Borussia Dortmund",
      won: 7,
      drawn: 3,
      lost: 1,
      goalsFor: 18,
      goalsAgainst: 9,
      points: 24,
    });
  });
});

describe("PFIE standings extraction model", () => {
  it("uses Parallel Responses low effort as its only structured extraction model", () => {
    expect(DEFAULT_PFIE_MODELS).toEqual(["parallel-low"]);
  });
});
describe("trusted standings publisher domains", () => {
  it("recognises the two South African table publishers as trusted", () => {
    expect(tierOf("stats.ladumaanalytics.co.za", ["psl.co.za"])).toBe("trusted");
    expect(tierOf("45min.co.za", ["psl.co.za"])).toBe("trusted");
    expect(tierOf("vi.nl", [])).toBe("trusted");
    expect(tierOf("skysports.com", [])).toBe("trusted");
    expect(tierOf("tntsports.co.uk", [])).toBe("trusted");
    expect(tierOf("foxsports.com", [])).toBe("trusted");
    expect(tierOf("espn.com", [])).toBe("trusted");
    expect(tierOf("transfermarkt.com", [])).toBe("trusted");
    expect(tierOf("cbssports.com", [])).toBe("trusted");
    expect(tierOf("rotascore.com", [])).toBe("trusted");
    expect(tierOf("statz.ai", [])).toBe("trusted");
    expect(tierOf("sportmetrics.org", [])).toBe("trusted");
    expect(tierOf("tribuna.com", [])).toBe("trusted");
    expect(tierOf("ninetyminutesplus.com", [])).toBe("trusted");
    expect(tierOf("theanalyst.com", [])).toBe("trusted");
    expect(tierOf("smartsoccerstats.eu", [])).toBe("trusted");
    expect(tierOf("scoremondo.com", [])).toBe("trusted");
    expect(tierOf("zeanball.online", [])).toBe("trusted");
    expect(tierOf("statsfera.com.tr", [])).toBe("trusted");
    expect(tierOf("ligue1schedule.com", [])).toBe("trusted");
    expect(tierOf("sportnewsafrica.com", [])).toBe("trusted");
    expect(tierOf("swissfootballdata.com", [])).toBe("trusted");
    expect(tierOf("keepstandings.com", [])).toBe("trusted");
    expect(tierOf("365scores.com", [])).toBe("trusted");
    expect(tierOf("tntsports.co.uk", [])).toBe("trusted");
  });
});
describe("launch standings coverage", () => {
  it("keeps the restoration competitions in the agreed launch order", () => {
    expect(STANDINGS_LAUNCH_KEYS).toEqual([
      "psl",
      "epl",
      "championship",
      "laliga",
      "ucl",
      "uecl",
      "bundesliga",
      "seriea",
      "ligue1",
      "caf-cc",
    ]);
    expect(STANDINGS_LAUNCH_KEYS).toHaveLength(10);
    expect(STANDINGS_POST_LAUNCH_KEYS).toContain("sa-championship");
    expect(STANDINGS_POST_LAUNCH_KEYS).toContain("caf-cl");
  });
});
describe("configured direct standings sources", () => {
  it("includes the official EFL embedded table and the Stat-Football independent table", () => {
    expect(STANDINGS_COMPETITIONS.championship?.pages).toContain(
      "https://www.stat-football.com/en/t/eng20.php",
    );
    expect(STANDINGS_COMPETITIONS.championship?.queries).toContain(
      "site:stat-football.com/en/t/eng20.php EFL Championship 2026/27 full table",
    );
    expect(tierOf("cbssports.com", [])).toBe("trusted");
    expect(tierOf("sportsmole.co.uk", [])).toBe("trusted");
    expect(STANDINGS_COMPETITIONS.championship?.pages).toContain(
      "https://www.efl.com/embeds/league-table/",
    );
  });
  it("includes the official Bundesliga table and independent DFB data centre", () => {
    expect(STANDINGS_COMPETITIONS.bundesliga?.pages).toContain(
      "https://www.bundesliga.com/de/bundesliga/tabelle",
    );
    expect(STANDINGS_COMPETITIONS.bundesliga?.pages).toContain(
      "https://datencenter.dfb.de/de/competitions/bundesliga/seasons/2026-2027/matchday/current",
    );
  });
  it("includes independent full-table sources for leagues that previously had no baseline", () => {
    expect(STANDINGS_COMPETITIONS.ligue1?.pages).toContain(
      "https://www.sportsmole.co.uk/football/ligue-1/table.html",
    );
    expect(STANDINGS_COMPETITIONS.ligue1?.pages).toContain(
      "https://www.skysports.com/ligue-1-table",
    );
    expect(STANDINGS_COMPETITIONS.ligue1?.pages).toContain(
      "https://www.espn.com/soccer/standings/_/league/fra.1",
    );
    expect(STANDINGS_COMPETITIONS.ligue1?.pages).toContain(
      "https://www.ligue1schedule.com/table/2026-27",
    );
    expect(STANDINGS_COMPETITIONS.ligue1?.pages).toContain(
      "https://www.ligue1schedule.com/table/2026-27",
    );
    expect(STANDINGS_COMPETITIONS.eredivisie?.pages).toContain(
      "https://www.vi.nl/competities/eredivisie/stand",
    );
    expect(STANDINGS_COMPETITIONS.eredivisie?.pages).toContain(
      "https://statz.ai/competitions/eredivisie",
    );
    expect(STANDINGS_COMPETITIONS.eredivisie?.pages).toContain(
      "https://sportmetrics.org/league/netherlands-eredivisie-75672/2026-27/",
    );
    expect(STANDINGS_COMPETITIONS.eredivisie?.pages).toContain(
      "https://www.flashscore.com/football/netherlands/eredivisie/standings/",
    );
    expect(STANDINGS_COMPETITIONS.primeira?.pages).toContain(
      "https://www.ligaportugal.pt/competition/618/liga-portugal-betclic/round/20262027?tab=standings",
    );
    expect(STANDINGS_COMPETITIONS["sa-championship"]?.pages).toContain(
      "https://globalsportsarchive.com/en/soccer/competition/motsepe-foundation-championship-2026-2027/80295",
    );
    expect(STANDINGS_COMPETITIONS.ucl?.pages).toContain(
      "https://www.uefa.com/uefachampionsleague/standings/",
    );
    expect(
      STANDINGS_COMPETITIONS.ucl?.pages?.indexOf(
        "https://www.cbssports.com/soccer/champions-league/standings/",
      ),
    ).toBe(1);
  });
  it("keeps La Liga direct tables within the five-source cap using independent publishers", () => {
    const pages = STANDINGS_COMPETITIONS.laliga?.pages ?? [];
    expect(pages).toHaveLength(5);
    expect(pages.length).toBeLessThanOrEqual(5);
    expect(pages).toEqual(
      expect.arrayContaining([
        "https://www.laliga.com/en-US/laliga-easports/standing",
        "https://www.skysports.com/football/competitions/la-liga/table",
        "https://www.tactix.football/standings?country=spain&league=140&season=2026",
        "https://footballedgelab.com/la-liga",
        "https://www.transfermarkt.com/laliga/tabelle/wettbewerb/ES1",
      ]),
    );
    expect(STANDINGS_COMPETITIONS.laliga?.queries).toHaveLength(5);
    const publisherKeys = [
      "laliga.com",
      "skysports.com",
      "tactix.football",
      "footballedgelab.com",
      "transfermarkt.com",
    ].map(independentSourceKey);
    expect(new Set(publisherKeys).size).toBe(5);
  });
});
it("configures official and independent Conference League standings sources", () => {
  expect(STANDINGS_COMPETITIONS.uecl?.teams).toBe(36);
  expect(STANDINGS_COMPETITIONS.uecl?.pages).toContain(
    "https://www.uefa.com/uefaconferenceleague/standings/",
  );
  expect(STANDINGS_COMPETITIONS.uecl?.pages).toContain("https://standings.nz/conference-league/");
  expect(STANDINGS_COMPETITIONS.uecl?.pages).toContain(
    "https://www.keepstandings.com/conference-league/table",
  );
  expect(tierOf("standings.nz", ["uefa.com"])).toBe("trusted");
  expect(tierOf("globalsportsarchive.com", ["psl.co.za"])).toBe("trusted");
  expect(STANDINGS_COMPETITIONS.uecl?.pages).not.toContain(
    "https://www.tntsports.co.uk/football/uefa-europa-conference-league/standings.shtml",
  );
});
describe("EFL Championship source configuration", () => {
  it("prioritizes the official EFL competition page and includes the embedded and independent tables", () => {
    const pages = STANDINGS_COMPETITIONS.championship?.pages ?? [];
    const queries = STANDINGS_COMPETITIONS.championship?.queries ?? [];

    expect(pages[0]).toBe("https://www.efl.com/competitions/efl-championship/");
    expect(pages).toContain("https://www.skysports.com/championship-table?dcmp=GameOn");
    expect(pages).toContain("https://www.bbc.com/sport/football/championship/table");
    expect(pages).toContain("https://www.stat-football.com/en/t/eng20.php");
    expect(
      queries.some((query) => query.includes("site:bbc.com/sport/football/championship/table")),
    ).toBe(true);
    expect(
      queries.some((query) =>
        query.includes("site:flashscore.com/football/england/championship/standings"),
      ),
    ).toBe(true);
    expect(pages).not.toContain("https://www.cbssports.com/soccer/efl-championship/standings/");
    expect(pages).not.toContain("https://www.sportsmole.co.uk/football/championship/table.html");
  });

  it("includes an independent ESPN table candidate", () => {
    expect(STANDINGS_COMPETITIONS.championship?.pages).toContain(
      "https://www.espn.com/soccer/standings/_/league/eng.2",
    );
    expect(tierOf("espn.com", ["efl.com"])).toBe("trusted");
    expect(tierOf("transfermarkt.com", ["efl.com"])).toBe("trusted");
  });
});

describe("Serie A live source configuration", () => {
  it("includes independent current-table sources for cross-checking", () => {
    expect(STANDINGS_COMPETITIONS.seriea?.pages).toContain(
      "https://www.bbc.com/sport/football/italian-serie-a/table",
    );
    expect(STANDINGS_COMPETITIONS.seriea?.pages).toContain(
      "https://www.skysports.com/serie-a-table",
    );
    expect(tierOf("bbc.com", ["legaseriea.it"])).toBe("trusted");
    expect(tierOf("skysports.com", ["legaseriea.it"])).toBe("trusted");
  });
});

describe("La Liga live source configuration", () => {
  it("includes the official La Liga table and independent publisher candidates", () => {
    expect(STANDINGS_COMPETITIONS.laliga?.pages).toContain(
      "https://www.laliga.com/en-US/laliga-easports/standing",
    );
    expect(STANDINGS_COMPETITIONS.laliga?.pages).toContain(
      "https://www.skysports.com/football/competitions/la-liga/table",
    );
    expect(STANDINGS_COMPETITIONS.laliga?.pages).toContain(
      "https://www.tactix.football/standings?country=spain&league=140&season=2026",
    );
    expect(STANDINGS_COMPETITIONS.laliga?.pages).toContain("https://footballedgelab.com/la-liga");
    expect(STANDINGS_COMPETITIONS.laliga?.pages).toContain(
      "https://www.transfermarkt.com/laliga/tabelle/wettbewerb/ES1",
    );
    expect(tierOf("skysports.com", ["laliga.com"])).toBe("trusted");
    expect(tierOf("tactix.football", ["laliga.com"])).toBe("trusted");
    expect(tierOf("footballedgelab.com", ["laliga.com"])).toBe("trusted");
    expect(tierOf("transfermarkt.com", ["laliga.com"])).toBe("trusted");
  });
});

describe("restored standings source coverage", () => {
  it("adds current independent sources for the previously failing launch competitions", () => {
    expect(STANDINGS_COMPETITIONS.psl?.pages).toContain(
      "https://nasiscore.co.za/south-africa/psl/table",
    );
    expect(STANDINGS_COMPETITIONS.psl?.pages).toContain(
      "https://scoremondo.com/en/competition/south-africa-premier-league-2983/standings",
    );
    expect(STANDINGS_COMPETITIONS.championship?.pages).toContain(
      "https://www.stat-football.com/en/t/eng20.php",
    );
    expect(STANDINGS_COMPETITIONS.ligue1?.pages).toContain(
      "https://www.skysports.com/ligue-1-table",
    );
    expect(STANDINGS_COMPETITIONS.ligue1?.pages).toContain(
      "https://www.espn.com/soccer/standings/_/league/fra.1",
    );
    expect(STANDINGS_COMPETITIONS.seriea?.allowVerifiedPlayedCorrections).toEqual(["Milan"]);
    expect(STANDINGS_COMPETITIONS.psl?.pages?.length).toBeLessThanOrEqual(6);
    expect(STANDINGS_COMPETITIONS.championship?.pages?.length).toBeLessThanOrEqual(6);
    expect(STANDINGS_COMPETITIONS.ligue1?.pages?.length).toBeLessThanOrEqual(6);
  });

  it("allows only the pending CAF Group C qualifier slot to expand from three to four teams", () => {
    expect(STANDINGS_COMPETITIONS["caf-cc"]?.groupTeamRanges).toEqual({
      C: { min: 3, max: 4 },
    });
    expect(STANDINGS_COMPETITIONS["caf-cc"]?.allowTeamCountIncrease).toBe(true);
    expect(STANDINGS_COMPETITIONS["caf-cc"]?.groups).toEqual(["A", "B", "C", "D"]);
  });
});

describe("validateTables", () => {
  const official = page("league.com", "official", 1, lines);
  it("accepts a complete, consistent table", () => {
    const { tables, rejected } = validateTables(raw(1), [official], 4, teams);
    expect(rejected).toEqual([]);
    expect(tables[0]!.rows.map((r) => r.team)).toEqual(teams);
  });
  it("matches German publisher spellings while requiring the full row statistics nearby", () => {
    const knownTeams = ["Bayern Munich", "Union Berlin", "Borussia Dortmund", "RB Leipzig"];
    const rows: RawStandingRow[] = [
      {
        source: 1,
        position: 1,
        team: "Bayern Munich",
        played: 10,
        won: 8,
        drawn: 1,
        lost: 1,
        goalsFor: 20,
        goalsAgainst: 5,
        points: 25,
        quote: "Bayern Munich 10 8 1 1 20 5 25",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 1,
        position: 2,
        team: "Union Berlin",
        played: 10,
        won: 6,
        drawn: 2,
        lost: 2,
        goalsFor: 18,
        goalsAgainst: 10,
        points: 20,
        quote: "Union Berlin 10 6 2 2 18 10 8 20",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 1,
        position: 3,
        team: "Borussia Dortmund",
        played: 10,
        won: 5,
        drawn: 3,
        lost: 2,
        goalsFor: 17,
        goalsAgainst: 11,
        points: 18,
        quote: "Borussia Dortmund 10 5 3 2 17 11 6 18",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 1,
        position: 4,
        team: "RB Leipzig",
        played: 10,
        won: 4,
        drawn: 2,
        lost: 4,
        goalsFor: 15,
        goalsAgainst: 13,
        points: 14,
        quote: "RB Leipzig 10 4 2 4 15 13 2 14",
        tableDate: null,
        tableDateQuote: null,
      },
    ];
    const source = page("bundesliga.com", "official", 1, [
      "Position",
      "Team",
      "Played",
      "Won",
      "Drawn",
      "Lost",
      "GF",
      "GA",
      "GD",
      "Pts",
      "1",
      "FC Bayern München",
      "10",
      "8",
      "1",
      "1",
      "20",
      "5",
      "15",
      "25",
      "2",
      "1. FC Union Berlin",
      "10",
      "6",
      "2",
      "2",
      "18",
      "10",
      "8",
      "20",
      "3",
      "Borussia Dortmund",
      "10",
      "5",
      "3",
      "2",
      "17",
      "11",
      "6",
      "18",
      "4",
      "RB Leipzig",
      "10",
      "4",
      "2",
      "4",
      "15",
      "13",
      "2",
      "14",
    ]);
    const result = validateTables(rows, [source], 4, knownTeams);
    expect(result.rejected).toEqual([]);
    expect(result.tables[0]?.rows.map((row) => row.team)).toEqual(knownTeams);
  });

  it("matches German team names when the publisher prints statistics on the same line", () => {
    const knownTeams = ["Bayern Munich", "Union Berlin", "Borussia Dortmund", "RB Leipzig"];
    const rows: RawStandingRow[] = [
      {
        source: 1,
        position: 1,
        team: "Bayern Munich",
        played: 10,
        won: 8,
        drawn: 1,
        lost: 1,
        goalsFor: 20,
        goalsAgainst: 5,
        points: 25,
        quote: "Bayern Munich 10 8 1 1 20 5 25",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 1,
        position: 2,
        team: "Union Berlin",
        played: 10,
        won: 6,
        drawn: 2,
        lost: 2,
        goalsFor: 18,
        goalsAgainst: 10,
        points: 20,
        quote: "Union Berlin 10 6 2 2 18 10 8 20",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 1,
        position: 3,
        team: "Borussia Dortmund",
        played: 10,
        won: 5,
        drawn: 3,
        lost: 2,
        goalsFor: 17,
        goalsAgainst: 11,
        points: 18,
        quote: "Borussia Dortmund 10 5 3 2 17 11 6 18",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 1,
        position: 4,
        team: "RB Leipzig",
        played: 10,
        won: 4,
        drawn: 2,
        lost: 4,
        goalsFor: 15,
        goalsAgainst: 13,
        points: 14,
        quote: "RB Leipzig 10 4 2 4 15 13 2 14",
        tableDate: null,
        tableDateQuote: null,
      },
    ];
    const source = page("bundesliga.com", "official", 1, [
      "1 FC Bayern München 10 8 1 1 20 5 15 25",
      "2 1. FC Union Berlin 10 6 2 2 18 10 8 20",
      "3 Borussia Dortmund 10 5 3 2 17 11 6 18",
      "4 RB Leipzig 10 4 2 4 15 13 2 14",
    ]);
    const result = validateTables(rows, [source], 4, knownTeams);
    expect(result.rejected).toEqual([]);
    expect(result.tables[0]?.rows.map((row) => row.team)).toEqual(knownTeams);
  });

  it("accepts source-published points below the WDL total when a deduction is applied", () => {
    const deductionQuote = "1 Alpha FC 10 7 2 1 20 8 20";
    const sourceLines = lines.map((line) =>
      line.startsWith("1 Alpha FC") ? deductionQuote : line,
    );
    const source = page("league.com", "official", 1, sourceLines);
    const rows = raw(1, (row) =>
      row.team === "Alpha FC" ? { ...row, points: 20, quote: deductionQuote } : row,
    );
    const result = validateTables(rows, [source], 4, teams);
    expect(result.rejected).toEqual([]);
    expect(result.tables[0]!.rows[0]!.points).toBe(20);
  });
  it("rejects bad arithmetic, wrong team counts and unsupported row statistics", () => {
    expect(
      validateTables(
        raw(1, (r) => (r.team === "Alpha FC" ? { ...r, points: 24 } : r)),
        [official],
        4,
      ).rejected[0]!.reason,
    ).toBe("points_Alpha FC");
    expect(validateTables(raw(1).slice(0, 3), [official], 4).rejected[0]!.reason).toMatch(
      /team_count/,
    );
    expect(
      validateTables(
        raw(1, (r) => ({ ...r, quote: "invented row", goalsFor: r.goalsFor + 1 })),
        [official],
        4,
      ).rejected[0]!.reason,
    ).toMatch(/row_evidence_not_on_page/);
  });
  it("rejects placeholder clubs instead of inventing a missing group entrant", () => {
    const placeholder = raw(1, (row) =>
      row.team === "Delta Rovers" ? { ...row, team: "TBC", quote: "4 TBC 10 0 0 0 0 0 0" } : row,
    );
    const source = page("league.com", "official", 1, [
      ...lines.slice(0, 3),
      "4 TBC 10 0 0 0 0 0 0",
    ]);
    const result = validateTables(placeholder, [source], 4);
    expect(result.rejected.some((item) => item.reason === "placeholder_team_not_allowed")).toBe(
      true,
    );
  });
  it("matches accentless source rows when the model includes a three-letter team code", () => {
    const sourceLines = [...lines];
    sourceLines[0] = "1 Atletico de Madrid 10 7 2 1 20 8 23";
    const source = page("league.com", "official", 1, sourceLines);
    const rows = raw(1, (r) =>
      r.team === "Alpha FC"
        ? { ...r, team: "ATM Atlético de Madrid", quote: "unmatched model quote" }
        : r,
    );
    const result = validateTables(rows, [source], 4);
    expect(result.rejected).toEqual([]);
    expect(result.tables[0]!.rows[0]!.team).toBe("ATM Atlético de Madrid");
  });
  it("accepts points-first source columns used by LaLiga", () => {
    const source = page("laliga.com", "official", 1, [
      "1 ATM Atlético de Madrid 28 12 9 1 2 23 10 +13",
      ...lines.slice(1),
    ]);
    const rows = raw(1, (r) =>
      r.team === "Alpha FC"
        ? {
            ...r,
            team: "ATM Atlético de Madrid",
            played: 12,
            won: 9,
            drawn: 1,
            lost: 2,
            goalsFor: 23,
            goalsAgainst: 10,
            points: 28,
            quote: "model quote",
          }
        : r,
    );
    const result = validateTables(rows, [source], 4);
    expect(result.rejected).toEqual([]);
    expect(result.tables).toHaveLength(1);
  });
  it("rejects incorrect statistics even when the copied quote itself is present", () => {
    const wrong = raw(1, (r) => (r.team === "Alpha FC" ? { ...r, goalsFor: r.goalsFor + 1 } : r));
    const result = validateTables(wrong, [official], 4, teams);
    expect(result.rejected[0]!.reason).toBe("row_evidence_not_on_page_Alpha FC");
  });
  it("rejects explicitly dated tables older than 72 hours", () => {
    const dateQuote = "Updated: 2026-11-17";
    const dated = page("league.com", "official", 1, [...lines, dateQuote]);
    const rows = raw(1, (r) => ({ ...r, tableDate: "2026-11-17", tableDateQuote: dateQuote }));
    const result = validateTables(rows, [dated], 4, teams, new Date("2026-11-22T12:00:00Z"));
    expect(result.rejected[0]!.reason).toBe("table_date_older_than_72h");
  });
  it("accepts a row when normalized quote formatting differs but the full numeric row is present", () => {
    const rows = raw(1, (r) => ({ ...r, quote: `Source row for ${r.team}` }));
    expect(validateTables(rows, [official], 4).tables).toHaveLength(1);
  });
  it("ignores an unverified model-extracted table date instead of rejecting an otherwise valid page", () => {
    const rows = raw(1, (r) => ({
      ...r,
      tableDate: "2026-11-17",
      tableDateQuote: "Updated 17 November 2026",
    }));
    const result = validateTables(rows, [official], 4, teams, new Date("2026-11-22T12:00:00Z"));
    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]!.tableDate).toBeNull();
  });
  it("treats the current SAST calendar date as today when UTC has not rolled over", () => {
    const dated = page("league.com", "official", 1, [...lines, "Updated: 22 November 2026"]);
    const rows = raw(1, (r) => ({ ...r, tableDate: "2026-11-22" }));
    const result = validateTables(rows, [dated], 4, teams, new Date("2026-11-21T23:30:00Z"));
    expect(result.rejected).toEqual([]);
    expect(result.tables).toHaveLength(1);
  });
  it("rejects a table date more than one day ahead in SAST", () => {
    const dated = page("league.com", "official", 1, [...lines, "Updated: 24 November 2026"]);
    const rows = raw(1, (r) => ({ ...r, tableDate: "2026-11-24" }));
    const result = validateTables(rows, [dated], 4, teams, new Date("2026-11-21T23:30:00Z"));
    expect(result.rejected[0]!.reason).toBe("table_date_in_future");
  });
  it("uses known team aliases when validating source row evidence", () => {
    const sourceLines = lines.map((line) => line.replace("Alpha FC", "Atletico Madrid"));
    const source = page("laliga.com", "official", 1, sourceLines);
    const rows = raw(1, (r) =>
      r.team === "Alpha FC"
        ? { ...r, team: "ATM Atlético de Madrid", quote: "unmatched quote" }
        : r,
    );
    const result = validateTables(rows, [source], 4, ["Atletico Madrid"]);
    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]!.rows[0]!.team).toBe("Atletico Madrid");
  });
  it("collapses exact duplicate rows from responsive page layouts but rejects conflicting duplicates", () => {
    const duplicateRows = [...raw(1), { ...raw(1)[0]!, team: "ALP Alpha FC" }];
    const duplicatePage = page("league.com", "official", 1, [...lines, lines[0]!]);
    expect(validateTables(duplicateRows, [duplicatePage], 4).tables).toHaveLength(1);
    const conflicting = [
      ...raw(1),
      {
        ...raw(1)[0]!,
        played: 9,
        won: 8,
        drawn: 0,
        lost: 1,
        goalsFor: 21,
        goalsAgainst: 8,
        points: 24,
        quote: "conflicting Alpha row",
      },
    ];
    expect(validateTables(conflicting, [duplicatePage], 4).rejected[0]!.reason).toBe(
      "duplicate_team_Alpha FC_10/7/2/1/20/8/23_vs_9/8/0/1/21/8/24",
    );
  });
  it("prefers the cumulative overall row over a home or away subset", () => {
    const overall = raw(1)[0]!;
    const subset = {
      ...overall,
      team: "ALP Alpha FC",
      position: 3,
      played: 5,
      won: 3,
      drawn: 1,
      lost: 1,
      goalsFor: 8,
      goalsAgainst: 4,
      points: 10,
      quote: "ALP Alpha FC 5 3 1 1 8 4 10",
    };
    const duplicatePage = page("league.com", "official", 1, [...lines, subset.quote]);
    const result = validateTables([...raw(1), subset], [duplicatePage], 4);
    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]!.rows.find((r) => r.team === "Alpha FC")).toMatchObject({
      played: 10,
      won: 7,
      points: 23,
    });
  });
  it("canonicalizes a known team alias before collapsing a repeated overall subset row", () => {
    const overall = raw(1)[0]!;
    const aliasSubset = {
      ...overall,
      team: "Alpha",
      position: 3,
      played: 5,
      won: 3,
      drawn: 1,
      lost: 1,
      goalsFor: 8,
      goalsAgainst: 4,
      points: 10,
      quote: "Alpha 5 3 1 1 8 4 10",
    };
    const aliasPage = page("league.com", "official", 1, [...lines, aliasSubset.quote]);
    const result = validateTables([...raw(1), aliasSubset], [aliasPage], 4, teams);
    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]!.rows.find((r) => r.team === "Alpha FC")).toMatchObject({
      played: 10,
      points: 23,
    });
  });
  it("accepts official competition ranking ties when explicitly enabled", () => {
    const tied = raw(1, (r) => (r.team === "Charlie City" ? { ...r, position: 2 } : r));
    expect(validateTables(tied, [official], 4).rejected[0]!.reason).toMatch(
      /^positions_not_1_to_n/,
    );
    expect(validateTables(tied, [official], 4, teams, new Date(), true).tables).toHaveLength(1);
  });
  it("rejects duplicate positions", () => {
    expect(
      validateTables(
        raw(1, (r) => (r.position === 2 ? { ...r, position: 1 } : r)),
        [official],
        4,
      ).rejected[0]!.reason,
    ).toBe("positions_not_1_to_n:dup_1:missing_2");
  });
});

describe("pre-launch standings selection", () => {
  it("prioritises the ten agreed competitions and defers Motsepe", () => {
    expect(STANDINGS_LAUNCH_KEYS).toEqual([
      "psl",
      "epl",
      "championship",
      "laliga",
      "ucl",
      "uecl",
      "bundesliga",
      "seriea",
      "ligue1",
      "caf-cc",
    ]);
    expect(STANDINGS_LAUNCH_KEYS).not.toContain("sa-championship");
    expect(STANDINGS_POST_LAUNCH_KEYS).toContain("sa-championship");
    expect(STANDINGS_COMPETITIONS.championship?.teams).toBe(24);
  });
});

describe("CAF Confederation Cup group standings", () => {
  const groups = ["A", "B", "C", "D"] as const;
  const groupedRaw = (source: number) =>
    groups.flatMap((group) =>
      teams.map((team, i) => ({
        source,
        group,
        position: i + 1,
        team: `${group} ${team}`,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
        quote: `${i + 1} ${group} ${team} 0 0 0 0 0 0 0`,
      })),
    );
  const groupedPage = (domain: string, index: number) =>
    page(
      domain,
      "trusted",
      index,
      groups.flatMap((group) => [
        `Group ${group}`,
        ...teams.map((team, i) => `${i + 1} ${group} ${team} 0 0 0 0 0 0 0`),
      ]),
    );

  it("configures four independent four-team group tables for launch", () => {
    expect(STANDINGS_COMPETITIONS["caf-cc"]?.teams).toBe(16);
    expect(STANDINGS_COMPETITIONS["caf-cc"]?.groups).toEqual(groups);
    expect(STANDINGS_COMPETITIONS["caf-cc"]?.teamsPerGroup).toBe(4);
    expect(STANDINGS_COMPETITIONS["caf-cc"]?.pages).toEqual(
      expect.arrayContaining([
        "https://www.365scores.com/football/league/caf-confederation-cup-627/standings",
        "https://globalsportsarchive.com/en/soccer/competition/totalenergies-caf-confederation-cup-2026-2027/81259",
      ]),
    );
  });

  it("validates and corroborates each group independently", () => {
    const first = validateTables(
      groupedRaw(1),
      [groupedPage("365scores.com", 1)],
      16,
      [],
      new Date(),
      false,
      groups,
      4,
    );
    const second = validateTables(
      groupedRaw(2),
      [groupedPage("globalsportsarchive.com", 2)],
      16,
      [],
      new Date(),
      false,
      groups,
      4,
    );
    expect(first.rejected).toEqual([]);
    expect(first.tables).toHaveLength(4);
    expect(first.tables.map((table) => table.group)).toEqual(groups);
    expect(first.tables.every((table) => table.rows.length === 4)).toBe(true);
    const chosen = chooseTables([...first.tables, ...second.tables], groups);
    expect(chosen).toHaveLength(4);
    expect(chosen?.map((selection) => selection.table.group)).toEqual(groups);
  });

  it("rejects a source that omits any one of the four groups", () => {
    const incomplete = groupedRaw(1).filter((row) => row.group !== "D");
    const result = validateTables(
      incomplete,
      [groupedPage("365scores.com", 1)],
      16,
      [],
      new Date(),
      false,
      groups,
      4,
    );
    expect(result.tables).toEqual([]);
    expect(result.rejected).toContainEqual({ source: 1, reason: "missing_groups_D" });
  });

  it("requires every group to have two independent publishers", () => {
    const first = validateTables(
      groupedRaw(1),
      [groupedPage("365scores.com", 1)],
      16,
      [],
      new Date(),
      false,
      groups,
      4,
    );
    const incompleteSecond = validateTables(
      groupedRaw(2).filter((row) => row.group !== "C"),
      [groupedPage("globalsportsarchive.com", 2)],
      16,
      [],
      new Date(),
      false,
      groups,
      4,
    );
    expect(chooseTables([...first.tables, ...incompleteSecond.tables], groups)).toBeNull();
  });
});

describe("EFL Championship team aliases", () => {
  it("reconciles common EFL table abbreviations", () => {
    expect(normaliseTeam("QPR")).toBe(normaliseTeam("Queens Park Rangers"));
    expect(normaliseTeam("Sheffield Utd")).toBe(normaliseTeam("Sheffield United"));
    expect(normaliseTeam("Sheffield Wed")).toBe(normaliseTeam("Sheffield Wednesday"));
    expect(normaliseTeam("Birmingham")).toBe(normaliseTeam("Birmingham City"));
    expect(normaliseTeam("West Brom")).toBe(normaliseTeam("West Bromwich Albion"));
    expect(normaliseTeam("Blackburn")).toBe(normaliseTeam("Blackburn Rovers"));
    expect(normaliseTeam("Swansea")).toBe(normaliseTeam("Swansea City"));
    expect(normaliseTeam("Bolton")).toBe(normaliseTeam("Bolton Wanderers"));
  });
});

describe("ambiguous Paris team shorthand", () => {
  it("does not silently map Paris to PSG when Paris FC is also a known club", () => {
    expect(resolveTeam("Paris", ["Paris Saint-Germain", "Paris FC"])).toBeNull();
    expect(resolveTeam("Paris FC", ["Paris Saint-Germain", "Paris FC"])).toBe("Paris FC");
  });
});
describe("UEFA Conference League participant aliases", () => {
  it("reconciles known duplicate fixture labels without broad ambiguous matching", () => {
    expect(normaliseTeam("Hearts")).toBe(normaliseTeam("Heart of Midlothian"));
    expect(normaliseTeam("AGF")).toBe(normaliseTeam("Aarhus"));
    expect(normaliseTeam("AGF Aarhus")).toBe(normaliseTeam("Aarhus"));
    expect(normaliseTeam("ST St.Truiden")).toBe(normaliseTeam("Sint-Truidense"));
    expect(normaliseTeam("L. Red Imps")).toBe(normaliseTeam("Lincoln Red Imps"));
    expect(normaliseTeam("Univ. Craiova")).toBe(normaliseTeam("Universitatea Craiova"));
    expect(normaliseTeam("Inter Club d Escaldes")).toBe(normaliseTeam("Inter Escaldes"));
    expect(normaliseTeam("FC Iberia 1999 Tiflis")).toBe(normaliseTeam("Iberia Tbilisi"));
    expect(normaliseTeam("FK Kairat")).toBe(normaliseTeam("Kairat Almaty"));
    expect(normaliseTeam("Borac Banja Luka")).toBe(normaliseTeam("Borac"));
    expect(normaliseTeam("Roter Stern Belgrad")).toBe(normaliseTeam("Crvena Zvezda"));
    expect(normaliseTeam("FC Kopenhagen")).toBe(normaliseTeam("Copenhagen"));
    expect(normaliseTeam("ZSKA Sofia")).toBe(normaliseTeam("CSKA Sofia"));
    expect(normaliseTeam("Paphos FC")).toBe(normaliseTeam("Pafos"));
    expect(normaliseTeam("FC Iberia 1999")).toBe(normaliseTeam("Iberia Tbilisi"));
  });
});
describe("UEFA Champions League cross-publisher team aliases", () => {
  it("reconciles CBS and FOX Sports abbreviations for the same UCL participants", () => {
    expect(normaliseTeam("LASK")).toBe(normaliseTeam("Linz"));
    expect(normaliseTeam("LASK Linz")).toBe(normaliseTeam("Linz"));
    expect(normaliseTeam("Manchester United")).toBe(normaliseTeam("Manchester Utd"));
    expect(normaliseTeam("PSV")).toBe(normaliseTeam("PSV Eindhoven"));
    expect(normaliseTeam("Slavia Praha")).toBe(normaliseTeam("Slavia Prague"));
    expect(normaliseTeam("Slovan Bratislava")).toBe(normaliseTeam("Slovan Bratisl."));
  });
});
describe("Bundesliga cross-publisher team aliases", () => {
  it("reconciles Bayer 04 Leverkusen and Bayer Leverkusen", () => {
    expect(normaliseTeam("Bayer 04 Leverkusen")).toBe(normaliseTeam("Bayer Leverkusen"));
    expect(normaliseTeam("Leverkusen")).toBe(normaliseTeam("Bayer Leverkusen"));
  });
});

describe("La Liga cross-publisher team aliases", () => {
  it("normalizes official LaLiga names to independent publisher names", () => {
    expect(normaliseTeam("Atlético de Madrid")).toBe(normaliseTeam("Atletico Madrid"));
    expect(normaliseTeam("Deportivo Alavés")).toBe(normaliseTeam("Alaves"));
    expect(normaliseTeam("Athletic")).toBe(normaliseTeam("Athletic Bilbao"));
    expect(normaliseTeam("Espanyol Barcelona")).toBe(normaliseTeam("Espanyol"));
    expect(normaliseTeam("RCD Espanyol de Barcelona")).toBe(normaliseTeam("Espanyol"));
    expect(normaliseTeam("Espanyol de Barcelona")).toBe(normaliseTeam("Espanyol"));
    expect(normaliseTeam("RC Deportivo")).toBe(normaliseTeam("Deportivo La Coruna"));
    expect(normaliseTeam("R. Racing Club")).toBe(normaliseTeam("Racing Santander"));
    expect(normaliseTeam("Celta")).toBe(normaliseTeam("Celta Vigo"));
    expect(normaliseTeam("CA Osasuna")).toBe(normaliseTeam("Osasuna"));
    expect(normaliseTeam("Levante UD")).toBe(normaliseTeam("Levante"));
    expect(normaliseTeam("RAC R. Racing Club")).toBe(normaliseTeam("Racing Santander"));
    expect(normaliseTeam("Dépor")).toBe(normaliseTeam("Deportivo La Coruna"));
    expect(normaliseTeam("ATM Atlético de Madrid")).toBe(normaliseTeam("Atletico Madrid"));
    expect(normaliseTeam("FC Barcelona")).toBe(normaliseTeam("Barcelona"));
  });
});
describe("standingsDisagreementHint", () => {
  it("names only teams and columns that need a source-local recheck", () => {
    const a = validateTables(raw(1), [page("a.com", "official", 1, lines)], 4).tables[0]!;
    const b = validateTables(raw(2), [page("b.com", "trusted", 2, lines)], 4).tables[0]!;
    const changed = {
      ...b,
      rows: b.rows.map((r) => (r.team === "Alpha FC" ? { ...r, goalsFor: r.goalsFor + 1 } : r)),
    };
    const hint = standingsDisagreementHint([a, changed]);
    expect(hint).toContain("Alpha FC");
    expect(hint).toContain("goals for");
    expect(hint).not.toContain("21");
  });
});
describe("chooseTable", () => {
  const a = page("site-a.com", "official", 1, lines);
  const b = page("site-b.com", "trusted", 2, lines);
  it("needs the official site or two agreeing sites", () => {
    const one = validateTables(raw(1), [a], 4).tables;
    expect(chooseTable(one)).toBeNull();
    const two = validateTables([...raw(1), ...raw(2)], [a, b], 4).tables;
    expect(chooseTable(two)).toMatchObject({ verdict: "two_sources" });
  });
  it("does not accept two sites that disagree on any full-table statistic", () => {
    const b2 = page(
      "site-b.com",
      "trusted",
      2,
      lines.map((l) => l.replace("10 7 2 1 20 8 23", "10 6 3 1 20 8 21")),
    );
    const rows = [
      ...raw(1),
      ...raw(2, (r) =>
        r.team === "Alpha FC"
          ? { ...r, won: 6, drawn: 3, points: 21, quote: b2.text.split("\n")[0]! }
          : r,
      ),
    ];
    expect(chooseTable(validateTables(rows, [a, b2], 4).tables)).toBeNull();
  });

  it("requires an official source to be independently corroborated", () => {
    expect(chooseTable(validateTables(raw(1), [a], 4).tables)).toBeNull();
  });

  it("does not count mirrored BBC domains as independent publishers", () => {
    expect(independentSourceKey("bbc.com")).toBe(independentSourceKey("bbc.co.uk"));
    expect(independentSourceKey("datencenter.dfb.de")).toBe(independentSourceKey("dfb.de"));
    expect(independentSourceKey("products.bundesliga.com")).toBe(
      independentSourceKey("bundesliga.com"),
    );
    expect(independentSourceKey("sports.espn.com")).toBe(independentSourceKey("espn.com"));
    expect(independentSourceKey("news.skysports.com")).toBe(independentSourceKey("skysports.com"));
    expect(independentSourceKey("www.premierleague.com")).toBe(
      independentSourceKey("premierleague.com"),
    );
    expect(independentSourceKey("www.tactix.football")).toBe(
      independentSourceKey("tactix.football"),
    );
    expect(independentSourceKey("stats.footballedgelab.com")).toBe(
      independentSourceKey("footballedgelab.com"),
    );
    const bbcCom = page("bbc.com", "trusted", 1, lines);
    const bbcUk = page("bbc.co.uk", "trusted", 2, lines);
    const tables = validateTables([...raw(1), ...raw(2)], [bbcCom, bbcUk], 4).tables;
    expect(chooseTable(tables)).toBeNull();
  });
  it("rejects Wikipedia as a live standings source", () => {
    const wiki = page("en.wikipedia.org", "trusted", 1, lines);
    expect(validateTables(raw(1), [wiki], 4).rejected[0]!.reason).toBe(
      "wikipedia_not_allowed_for_live_standings",
    );
  });
});

describe("CAF Confederation Cup group validation", () => {
  const groups = ["A", "B", "C", "D"];
  const groupMembers: Record<string, string[]> = {
    A: ["Alpha A", "Bravo A", "Charlie A", "Delta A"],
    B: ["Alpha B", "Bravo B", "Charlie B", "Delta B"],
    C: ["Alpha C", "Bravo C", "Charlie C"],
    D: ["Alpha D", "Bravo D", "Charlie D", "Delta D"],
  };
  const rows: RawStandingRow[] = [];
  const sourceLines: string[] = [];
  for (const group of groups) {
    groupMembers[group]!.forEach((team, index) => {
      const quote = `${index + 1} ${team} 0 0 0 0 0 0 0`;
      sourceLines.push(quote);
      rows.push({
        source: 1,
        group,
        position: index + 1,
        team,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
        quote,
      });
    });
  }
  const source = page("cafonline.com", "official", 1, sourceLines);
  const known = Object.values(groupMembers).flat();

  it("accepts all four groups while Group C has three confirmed teams", () => {
    const result = validateTables(
      rows,
      [source],
      16,
      known,
      new Date("2026-11-27T12:00:00Z"),
      false,
      groups,
      4,
      {
        C: { min: 3, max: 4 },
      },
    );
    expect(result.rejected).toEqual([]);
    expect(result.tables.map((table) => table.group).sort()).toEqual(groups);
    expect(result.tables.find((table) => table.group === "C")?.rows).toHaveLength(3);
  });

  it("rejects Group C if it falls below three confirmed teams", () => {
    const incomplete = rows.filter((row) => !(row.group === "C" && row.position === 3));
    const result = validateTables(
      incomplete,
      [source],
      16,
      known,
      new Date("2026-11-27T12:00:00Z"),
      false,
      groups,
      4,
      {
        C: { min: 3, max: 4 },
      },
    );
    expect(result.rejected.some((item) => item.reason.includes("team_count_2_expected_3-4"))).toBe(
      true,
    );
  });
});

describe("tableRegression", () => {
  it("ignores a source-specific league label for single-table team identity", () => {
    const previous = validateTables(
      raw(1),
      [page("old.com", "trusted", 1, lines)],
      4,
    ).tables[0]!.rows.map((row) => ({ ...row, group: "" }));
    const candidate = previous.map((row) => ({ ...row, group: "Betway Premiership" }));
    expect(tableRegression(candidate, previous)).toBeNull();
  });

  it("rejects a table that moves played matches or statistics backwards", () => {
    const previous = validateTables(raw(1), [page("old.com", "trusted", 1, lines)], 4).tables[0]!
      .rows;
    const stale = previous.map((r) =>
      r.team === "Alpha FC" ? { ...r, played: 9, won: 6, points: 20 } : r,
    );
    expect(tableRegression(stale, previous)).toBe("played_regressed_Alpha FC");
  });
  it("allows goals-only corrections when two independent tables corroborate them", () => {
    const previous = validateTables(raw(1), [page("old.com", "trusted", 1, lines)], 4).tables[0]!
      .rows;
    const corrected = previous.map((r) =>
      r.team === "Alpha FC" ? { ...r, goalsFor: r.goalsFor + 2 } : r,
    );
    expect(tableRegression(corrected, previous)).toBe(
      "goalsFor_changed_without_new_matches_Alpha FC",
    );
    expect(tableRegression(corrected, previous, true)).toBeNull();
  });
  it("allows two-source-corroborated goal and record corrections when no matches were added", () => {
    const previous = validateTables(raw(1), [page("old.com", "trusted", 1, lines)], 4).tables[0]!
      .rows;
    const corrected = previous.map((row) =>
      row.team === "Alpha FC"
        ? { ...row, won: 8, drawn: 1, lost: 1, goalsFor: row.goalsFor + 2, points: 25 }
        : row,
    );
    expect(tableRegression(corrected, previous, true, [], false, true)).toBeNull();
  });
  it("still rejects points and win/draw/loss changes without additional matches", () => {
    const previous = validateTables(raw(1), [page("old.com", "trusted", 1, lines)], 4).tables[0]!
      .rows;
    const changedPoints = previous.map((r) =>
      r.team === "Alpha FC" ? { ...r, points: r.points + 3 } : r,
    );
    expect(tableRegression(changedPoints, previous, true)).toBe(
      "points_changed_without_new_matches_Alpha FC",
    );
  });
  it("allows a verified points-deduction correction without changing match records", () => {
    const previous = validateTables(raw(1), [page("old.com", "trusted", 1, lines)], 4).tables[0]!
      .rows;
    const deductionQuote = "1 Alpha FC 10 7 2 1 20 8 20";
    const sourceLines = lines.map((line) =>
      line.startsWith("1 Alpha FC") ? deductionQuote : line,
    );
    const rows = raw(1, (row) =>
      row.team === "Alpha FC" ? { ...row, points: 20, quote: deductionQuote } : row,
    );
    const candidate = validateTables(rows, [page("new.com", "trusted", 1, sourceLines)], 4)
      .tables[0]!.rows;
    expect(tableRegression(candidate, previous, false, [], false, true)).toBeNull();
  });

  it("allows one verified new team when a pending group qualifier is confirmed", () => {
    const previous: StandingRow[] = [
      {
        group: "C",
        position: 1,
        team: "Alpha C",
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
      },
      {
        group: "C",
        position: 2,
        team: "Bravo C",
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
      },
      {
        group: "C",
        position: 3,
        team: "Charlie C",
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
      },
    ];
    const candidate = [
      ...previous,
      {
        group: "C",
        position: 4,
        team: "Delta C",
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
      },
    ];
    expect(tableRegression(candidate, previous)).toBe("team_count_changed_from_previous_snapshot");
    expect(tableRegression(candidate, previous, false, [], true)).toBeNull();
  });

  it("allows a corroborated one-match correction for the configured Serie A team only", () => {
    const previous: StandingRow[] = [
      {
        position: 1,
        team: "Milan",
        played: 13,
        won: 8,
        drawn: 4,
        lost: 1,
        goalsFor: 32,
        goalsAgainst: 18,
        points: 28,
      },
    ];
    const corrected: StandingRow[] = [
      {
        position: 1,
        team: "Milan",
        played: 12,
        won: 8,
        drawn: 3,
        lost: 1,
        goalsFor: 28,
        goalsAgainst: 14,
        points: 27,
      },
    ];
    expect(tableRegression(corrected, previous)).toBe("played_regressed_Milan");
    expect(tableRegression(corrected, previous, false, ["Milan"])).toBeNull();
    expect(tableRegression(corrected, previous, false, ["Inter"])).toBe("played_regressed_Milan");
  });

  it("accepts a snapshot that includes additional completed matches without reducing existing totals", () => {
    const previous = validateTables(raw(1), [page("old.com", "trusted", 1, lines)], 4).tables[0]!
      .rows;
    const newer = previous.map((r) =>
      r.team === "Alpha FC" ? { ...r, played: 11, won: 8, points: 26 } : r,
    );
    expect(tableRegression(newer, previous)).toBeNull();
  });
});
describe("standingsRequest", () => {
  it("includes group-specific notes so a pending qualifier is not invented or omitted", () => {
    const request = standingsRequest({
      competition: "CAF Confederation Cup",
      season: "2026/27",
      sources: [page("365scores.com", "trusted", 1, lines)],
      groups: ["A", "B", "C", "D"],
      groupNotes: "Group C currently has three confirmed teams; the fourth place is pending.",
    });
    expect(request.system).toContain("Group C currently has three confirmed teams");
  });
  it("pins extraction to one source and includes targeted retry guidance", () => {
    const request = standingsRequest({
      competition: "Premier League",
      season: "2026/27",
      sources: [page("premierleague.com", "official", 2, lines)],
      retryHint: "wdl_Aston Villa",
    });
    expect(request.system).toContain("every row must use that exact source n value");
    expect(request.prompt).toContain("wdl_Aston Villa");
    expect(request.prompt).toContain("Copy exact values from this page only");
    expect(request.system).toContain("extract only the Total/Overall league table");
    expect(request.system).toContain("Ignore projected, predicted, simulated, modelled");
    expect(request.system).toContain("return each club exactly once");
  });
});
describe("team aliases", () => {
  it("normalizes Atlético de Madrid to the same identity as Atletico Madrid", () => {
    expect(normaliseTeam("Atlético de Madrid")).toBe(normaliseTeam("Atletico Madrid"));
  });
});
describe("parseStandings", () => {
  it("parses a complete Markdown standings table without a model call", () => {
    const markdown = [
      "| Pos | Team | P | W | D | L | GF | GA | GD | Pts |",
      "|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|",
      "| 1 | Arsenal | 10 | 8 | 1 | 1 | 22 | 6 | 16 | 25 |",
      "| 2 | Chelsea | 10 | 7 | 2 | 1 | 20 | 8 | 12 | 23 |",
      "| 3 | Liverpool | 10 | 6 | 2 | 2 | 18 | 10 | 8 | 20 |",
      "| 4 | Aston Villa | 10 | 6 | 1 | 3 | 17 | 12 | 5 | 19 |",
    ].join("\n");
    const rows = parseStandingsMarkdown(markdown, 3);
    expect(rows).toHaveLength(4);
    expect(rows?.[0]).toMatchObject({
      source: 3,
      position: 1,
      team: "Arsenal",
      played: 10,
      won: 8,
      drawn: 1,
      lost: 1,
      goalsFor: 22,
      goalsAgainst: 6,
      points: 25,
    });
  });

  it("rejects Markdown without the full required standings columns", () => {
    expect(
      parseStandingsMarkdown("| Pos | Team | Pts |\n|---|---|---|\n| 1 | Arsenal | 25 |", 1),
    ).toBeNull();
  });

  it("rejects invalid JSON", () => expect(parseStandings("nope")).toBeNull());
});

const obs = (domain: string, tier: Observation["tier"], hs: number, as: number): Observation => ({
  source: 1,
  home: "Alpha FC",
  away: "Bravo United",
  date: "2026-11-01",
  time: null,
  tz: null,
  status: "finished",
  homeScore: hs,
  awayScore: as,
  quote: "Alpha FC 2-1 Bravo United",
  domain,
  tier,
  kickoffUtc: null,
});

describe("verifyHistory", () => {
  it("keeps a score confirmed by two sites or the official site", () => {
    expect(
      verifyHistory([obs("a.com", "other", 2, 1), obs("b.com", "other", 2, 1)], "epl").rows,
    ).toHaveLength(1);
    expect(verifyHistory([obs("league.com", "official", 2, 1)], "epl").rows).toHaveLength(1);
  });
  it("drops single-source and conflicting scores", () => {
    expect(verifyHistory([obs("a.com", "trusted", 2, 1)], "epl").rows).toHaveLength(0);
    expect(
      verifyHistory([obs("a.com", "other", 2, 1), obs("b.com", "other", 1, 1)], "epl").unverified,
    ).toBe(1);
  });
  it("needs a backfill when a quarter of teams have fewer than five results", () => {
    expect(needsBackfill(new Map([["alpha fc", 5]]), ["Alpha FC", "Bravo United"])).toBe(true);
    expect(
      needsBackfill(
        new Map([
          ["alpha", 5],
          ["bravo united", 6],
        ]),
        ["Alpha FC", "Bravo United"],
      ),
    ).toBe(false);
  });
});

describe("scheduling", () => {
  const now = new Date("2026-11-15T02:10:00Z");
  const s = (over: Partial<SyncStatusRow>): SyncStatusRow => ({
    job: "standings",
    scope: "epl",
    lastAttemptAt: null,
    lastSuccessAt: null,
    consecutiveFailures: 0,
    ...over,
  });
  it("runs a first sync and backs off after failures", () => {
    expect(standingsDue(undefined, undefined, now)).toBe(true);
    expect(
      retryDue(s({ lastAttemptAt: "2026-11-15T02:00:00Z", consecutiveFailures: 1 }), now),
    ).toBe(false);
    expect(
      retryDue(s({ lastAttemptAt: "2026-11-15T01:40:00Z", consecutiveFailures: 1 }), now),
    ).toBe(true);
    expect(
      retryDue(s({ lastAttemptAt: "2026-11-15T00:00:00Z", consecutiveFailures: 3 }), now),
    ).toBe(false);
  });
  it("refreshes priority tables every 12 hours and other tables every 24 hours", () => {
    const fresh = s({
      lastSuccessAt: "2026-11-14T20:10:00Z",
      lastAttemptAt: "2026-11-14T20:10:00Z",
    });
    expect(standingsDue(fresh, undefined, now, 12)).toBe(false);
    expect(standingsDue(fresh, undefined, now, 24)).toBe(false);
    const due12h = s({
      lastSuccessAt: "2026-11-14T14:10:00Z",
      lastAttemptAt: "2026-11-14T14:10:00Z",
    });
    expect(standingsDue(due12h, undefined, now, 12)).toBe(true);
    expect(standingsDue(due12h, undefined, now, 24)).toBe(false);
    expect(standingsDue(fresh, Date.parse("2026-11-15T01:00:00Z"), now, 12)).toBe(true);
    const backoff = s({
      lastSuccessAt: "2026-11-14T20:10:00Z",
      lastAttemptAt: "2026-11-15T01:30:00Z",
      consecutiveFailures: 3,
    });
    expect(standingsDue(backoff, undefined, now, 12)).toBe(false);
    expect(standingsDue(backoff, undefined, now, 12, true)).toBe(true);
  });
  it("waits for the rest of the matchday before a result-triggered refresh, for at most six hours", () => {
    const fresh = s({
      lastSuccessAt: "2026-11-14T20:10:00Z",
      lastAttemptAt: "2026-11-14T20:10:00Z",
    });
    const justFinished = Date.parse("2026-11-15T01:00:00Z");
    // Other matches of the matchday still open: wait.
    expect(standingsDue(fresh, justFinished, now, 12, false, true)).toBe(false);
    // Matchday over: refresh once.
    expect(standingsDue(fresh, justFinished, now, 12, false, false)).toBe(true);
    // A result waiting six hours or more refreshes even mid-matchday.
    const old = s({ lastSuccessAt: "2026-11-14T16:00:00Z", lastAttemptAt: "2026-11-14T16:00:00Z" });
    expect(standingsDue(old, Date.parse("2026-11-14T19:00:00Z"), now, 12, false, true)).toBe(true);
    // The 12-hour refresh and forced runs are unaffected.
    const due12h = s({
      lastSuccessAt: "2026-11-14T14:10:00Z",
      lastAttemptAt: "2026-11-14T14:10:00Z",
    });
    expect(standingsDue(due12h, undefined, now, 12, false, true)).toBe(true);
    expect(standingsDue(fresh, justFinished, now, 12, true, true)).toBe(true);
  });
});

describe("seasonWindows", () => {
  it("covers last season and this season up to the form window, newest first, skipping the close season", () => {
    const w = seasonWindows(new Date("2026-11-15T02:00:00Z"));
    expect(w[0]!.end <= "2026-10-04").toBe(true);
    expect(w.at(-1)!.start).toBe("2025-08-01");
    expect(w.every((x) => x.start <= x.end)).toBe(true);
    expect(w.every((x) => Date.parse(x.end) - Date.parse(x.start) <= 6 * 86_400_000)).toBe(true);
    expect(w.some((x) => x.start.startsWith("2026-07") && x.end.slice(5, 7) === "07")).toBe(false);
    expect(new Set(w.map((x) => x.start)).size).toBe(w.length);
  });

  it("keeps three seasons for the launch cup competitions without expanding unrelated leagues", () => {
    const now = new Date("2026-11-15T02:00:00Z");
    for (const key of ["ucl", "uecl", "caf-cc"] as const) {
      expect(seasonWindows(now, key).at(-1)!.start).toBe("2024-08-01");
    }
    expect(seasonWindows(now, "epl").at(-1)!.start).toBe("2025-08-01");
  });
});

describe("seasonQueries", () => {
  it("uses exact dates, the month names and a weekend round-up phrasing", () => {
    const q = seasonQueries("Premier League", "2026-09-25", "2026-10-01");
    expect(q[0]).toBe("Premier League results 25 September 2026 to 1 October 2026");
    expect(q[1]).toContain("weekend round-up");
    expect(q[1]).toContain("September 2026 October 2026");
    expect(q.every((x) => x.startsWith("Premier League"))).toBe(true);
  });

  it("adds a club query only when clubs are known, capped at four", () => {
    expect(seasonQueries("Premier League", "2026-09-25", "2026-10-01")).toHaveLength(3);
    const q = seasonQueries("Betway Premiership", "2026-09-25", "2026-10-01", [
      "Kaizer Chiefs",
      "Orlando Pirates",
      "Mamelodi Sundowns",
      "Stellenbosch",
      "Cape Town City",
    ]);
    expect(q).toHaveLength(4);
    expect(q[3]).toBe(
      "Kaizer Chiefs Orlando Pirates Mamelodi Sundowns Stellenbosch results September 2026 October 2026",
    );
  });
});

describe("season backfill sync", () => {
  const long = Array.from(
    { length: 8 },
    (_, i) =>
      `UEFA Champions League historical results and final score table. Match ${i + 1}: Team A 2-1 Team B.`,
  ).join("\n");
  const answer = (matches: unknown[]) => JSON.stringify({ matches });
  const make = (replies: string[]) => {
    const recorded: { ok: boolean; error: string | null }[] = [];
    let calls = 0;
    const deps = {
      search: {
        name: "fake",
        search: async () => [
          { url: "https://www.uefa.com/a", title: "a", excerpt: long, publishedAt: null },
        ],
      },
      extract: {
        name: "fake",
        extract: async () => ({ markdown: long }),
      },
      llm: {
        name: "fake",
        generate: async () => ({
          text: replies[Math.min(calls++, replies.length - 1)]!,
          model: "m",
        }),
      },
      models: DEFAULT_PFIE_MODELS.slice(0, 1),
      now: () => new Date("2026-11-15T02:00:00Z"),
      store: {
        statuses: async (): Promise<SyncStatusRow[]> => [],
        latestFinished: async () => new Map(),
        knownTeams: async () => [],
        completedCounts: async () => new Map(),
        replaceStandings: async () => 0,
        insertHistory: async (rows: unknown[]) => rows.length,
        record: async (
          _j: string,
          _s: string,
          ok: boolean,
          error: string | null,
          _meta: Record<string, unknown>,
        ) => {
          recorded.push({ ok, error });
        },
      },
    };
    return { deps, recorded, calls: () => calls };
  };

  it("retries once with fewer sources when the answer is not valid JSON", async () => {
    const { deps, recorded, calls } = make(["{ truncated", answer([])]);
    const out = await runTablesSync(deps as never, {
      job: "season",
      only: ["ucl"],
      maxJobs: 1,
    });
    // Sources are now read one at a time and each unreadable answer gets its own retry.
    expect(calls()).toBeGreaterThanOrEqual(2);
    expect(out.ran[0]!.detail).toContain("no verified results");
    expect(recorded.at(-1)!.error).toBe("no verified results on the sources");
  });

  it("reports invalid JSON when the retry fails too", async () => {
    const { deps, recorded, calls } = make(["{ bad", "{ still bad"]);
    await runTablesSync(deps as never, { job: "season", only: ["ucl"], maxJobs: 1 });
    // Sources are now read one at a time and each unreadable answer gets its own retry.
    expect(calls()).toBeGreaterThanOrEqual(2);
    // Unreadable answers are counted per source (meta.parseFailures) and surface as a failed, unverified window.
    expect(recorded.at(-1)!.error).toBe("no verified results on the sources");
  });

  it("skips leagues the archive import covers", async () => {
    const { deps } = make([answer([])]);
    const out = await runTablesSync(deps as never, { job: "season", only: ["psl"], maxJobs: 1 });
    expect(out.seasonDue).toBe(0);
  });

  it("leaves a window alone after six failures in a row", async () => {
    const { deps } = make([answer([])]);
    const windows = seasonWindows(deps.now(), "ucl");
    const failed = windows.map((w) => ({
      job: "season" as const,
      scope: `ucl:${w.start}`,
      lastAttemptAt: "2026-11-01T00:00:00Z",
      lastSuccessAt: null,
      consecutiveFailures: 6,
    }));
    deps.store.statuses = async () => failed;
    const out = await runTablesSync(deps as never, {
      job: "season",
      only: ["ucl"],
      maxJobs: 3,
    });
    expect(out.seasonDue).toBe(0);
  });
});

describe("history sync", () => {
  it("uses the requested history window start and verifies a result when two archive publishers agree", async () => {
    const pageText = `CAF Confederation Cup results 20 October 2026. Al Ahly 1-0 Raja Casablanca. ${"Match report and final score. ".repeat(20)}`;
    const answer = JSON.stringify({
      matches: [
        {
          source: 1,
          home: "Al Ahly",
          away: "Raja Casablanca",
          date: "2026-10-20",
          time: null,
          tz: null,
          status: "finished",
          homeScore: 1,
          awayScore: 0,
          quote: "Al Ahly 1-0 Raja Casablanca",
        },
        {
          source: 2,
          home: "Al Ahly",
          away: "Raja Casablanca",
          date: "2026-10-20",
          time: null,
          tz: null,
          status: "finished",
          homeScore: 1,
          awayScore: 0,
          quote: "Al Ahly 1-0 Raja Casablanca",
        },
      ],
    });
    const inserted: unknown[] = [];
    const records: { ok: boolean; error: string | null }[] = [];
    const deps = {
      search: {
        name: "fake",
        search: async () => [
          {
            url: "https://www.cafonline.com/caf-confederation-cup/news/results",
            title: "Official CAF results",
            excerpt: pageText,
            publishedAt: null,
          },
        ],
      },
      extract: { name: "fake", extract: async () => ({ markdown: pageText }) },
      llm: { name: "fake", generate: async () => ({ text: answer, model: "m" }) },
      models: DEFAULT_PFIE_MODELS.slice(0, 1),
      now: () => new Date("2026-11-28T03:00:00Z"),
      store: {
        statuses: async (): Promise<SyncStatusRow[]> => [],
        latestFinished: async () => new Map(),
        knownTeams: async () => ["Al Ahly", "Raja Casablanca"],
        completedCounts: async () => new Map(),
        replaceStandings: async () => 0,
        insertHistory: async (rows: unknown[]) => {
          inserted.push(...rows);
          return rows.length;
        },
        record: async (
          _job: string,
          _scope: string,
          ok: boolean,
          error: string | null,
          _meta: Record<string, unknown>,
        ) => {
          records.push({ ok, error });
        },
      },
    };
    const report = await runTablesSync(deps as never, {
      job: "history",
      only: ["caf-cc"],
      maxJobs: 1,
    });
    expect(report.ran[0]?.ok).toBe(true);
    expect(records.at(-1)).toEqual({ ok: true, error: null });
    expect(inserted).toHaveLength(1);
  });
});

describe("PFIE match evidence validation", () => {
  const source: PfieSource = {
    index: 1,
    url: "https://www.uefa.com/results",
    domain: "uefa.com",
    tier: "official",
    text: "Tuesday 13 October 2026\\nArsenal 3-0 Lille\\nWednesday 14 October 2026\\nRoma 3-4 Real Madrid",
    via: "extract",
  };
  const window = {
    from: new Date("2026-10-13T00:00:00Z"),
    to: new Date("2026-10-14T23:59:59Z"),
    now: new Date("2026-11-28T00:00:00Z"),
  };
  const observation = (overrides: Partial<RawObservation> = {}): RawObservation => ({
    source: 1,
    home: "Arsenal",
    away: "Lille",
    date: "2026-10-13",
    time: null,
    tz: null,
    status: "finished",
    homeScore: 3,
    awayScore: 0,
    quote: "Arsenal 3-0 defeated Lille",
    ...overrides,
  });
  it("accepts adjacent team and exact score evidence when a page splits table cells", () => {
    const result = validateObservations([observation()], [source], window);
    expect(result.accepted).toHaveLength(1);
    expect(result.rejected).toEqual([]);
  });
  it("rejects a score that does not appear with the named teams on the page", () => {
    const result = validateObservations(
      [observation({ homeScore: 2, quote: "Arsenal 2-0 Lille" })],
      [source],
      window,
    );
    expect(result.accepted).toHaveLength(0);
    expect(result.rejected[0]?.reason).toBe("quote_not_on_page");
  });
  it("resolves a known short team name before checking source evidence", () => {
    const psgSource: PfieSource = {
      ...source,
      text: "Tuesday 13 October 2026\\nParis Saint-Germain 2-0 Lille",
    };
    const result = validateObservations(
      [observation({ home: "PSG", homeScore: 2, awayScore: 0, quote: "PSG beat Lille" })],
      [psgSource],
      { ...window, knownTeams: ["Paris Saint-Germain", "Lille"] },
    );
    expect(result.accepted).toHaveLength(1);
  });
  it("accepts a non-verbatim quote only when exact teams and score are independently visible", () => {
    const result = validateObservations(
      [observation({ quote: "Arsenal defeated Lille", homeScore: 3, awayScore: 0 })],
      [source],
      window,
    );
    expect(result.accepted).toHaveLength(1);
  });
  it("continues to accept an exact verbatim source quote", () => {
    const result = validateObservations(
      [observation({ quote: "Arsenal 3-0 Lille" })],
      [source],
      window,
    );
    expect(result.accepted).toHaveLength(1);
  });
});
describe("official history source preference", () => {
  it("uses the official competition archive alone when it is available", () => {
    const hits = [
      { url: "https://www.uefa.com/results", title: "Official results" },
      { url: "https://www.theguardian.com/football/results", title: "News results" },
    ];
    expect(preferAuthoritativeSources(hits, ["uefa.com"])).toEqual([hits[0]]);
  });
  it("includes secondary sources for a controlled corroboration retry", () => {
    const hits = [
      { url: "https://www.uefa.com/results", title: "Official results" },
      { url: "https://www.theguardian.com/football/results", title: "News results" },
    ];
    expect(preferAuthoritativeSources(hits, ["uefa.com"], true)).toEqual(hits);
  });
  it("retains trusted sources when no official result page is found", () => {
    const hits = [
      { url: "https://www.theguardian.com/football/results", title: "News results" },
      { url: "https://www.cbssports.com/soccer/results", title: "Scores" },
    ];
    expect(preferAuthoritativeSources(hits, ["uefa.com"])).toEqual(hits);
  });
});

describe("official cup history search targets", () => {
  it("targets the current and prior UEFA season result archives", () => {
    expect(seasonQueries("UEFA Champions League", "2026-10-09", "2026-10-15")).toContain(
      "https://www.uefa.com/uefachampionsleague/news/02a8-2174c9e9019d-f909a77bd77a-1000--2026-27-champions-league-all-the-league-phase-fixtures-and-results/",
    );
    expect(seasonQueries("UEFA Conference League", "2025-10-02", "2025-10-08")).toContain(
      "https://www.uefa.com/uefaconferenceleague/news/02a8-2174cb200f25-b94693ddff4e-1000--2026-27-conference-league-league-phase-fixtures/",
    );
  });
  it("targets official CAF match-result archives across both seasons", () => {
    const queries = seasonQueries("CAF Confederation Cup", "2026-10-16", "2026-10-22");
    expect(queries).toContain(
      "https://www.cafonline.com/caf-confederation-cup/news/surprise-results-shake-up-totalenergies-caf-confederation-cup-group-stage-race/",
    );
    expect(queries).toContain(
      "https://www.cafonline.com/caf-confederation-cup/news/full-results-of-first-leg-of-first-preliminary-stage-of-202526-totalenergies-caf-confederation-cup/",
    );
  });
});

describe("CAF 2026/27 derived group standings", () => {
  it("calculates a provisional 15-team table from verified group-stage results and keeps Group C at three confirmed clubs", () => {
    const results: CafGroupStageResult[] = [
      {
        home: "Azam",
        away: "Ahli Tripoli",
        kickoffAt: "2026-11-27T13:00:00Z",
        homeScore: 1,
        awayScore: 2,
      },
    ];
    const rows = buildCafGroupStandings(results);
    expect(rows).toHaveLength(15);
    expect(
      ["A", "B", "C", "D"].map((group) => rows.filter((row) => row.group === group).length),
    ).toEqual([4, 4, 3, 4]);
    expect(rows.find((row) => row.team === "Al Ahly Tripoli")).toMatchObject({
      group: "B",
      played: 1,
      won: 1,
      points: 3,
      goalsFor: 2,
      goalsAgainst: 1,
    });
    expect(rows.find((row) => row.team === "Azam FC")).toMatchObject({
      group: "B",
      played: 1,
      lost: 1,
      points: 0,
      goalsFor: 1,
      goalsAgainst: 2,
    });
    expect(rows.filter((row) => row.group === "C").every((row) => row.played === 0)).toBe(true);
  });

  it("does not count preliminary-round matches or cross-group fixtures", () => {
    const rows = buildCafGroupStandings([
      {
        home: "CR Belouizdad",
        away: "AC Douane",
        kickoffAt: "2026-11-27T19:00:00Z",
        homeScore: 1,
        awayScore: 0,
      },
    ]);
    expect(rows.every((row) => row.played === 0)).toBe(true);
  });
});

describe("Ligue 1 team aliases", () => {
  it("normalises Stade Rennais to Rennes across table publishers", () => {
    expect(normaliseTeam("Stade Rennais")).toBe("rennes");
  });
});

describe("cup history source attribution", () => {
  it("extracts sources separately and accepts only two-domain score agreement when official extraction is empty", async () => {
    const replies = [
      JSON.stringify({ matches: [] }), // official-only attempt
      JSON.stringify({ matches: [] }), // official page in corroboration retry
      JSON.stringify({
        matches: [
          {
            source: 1,
            home: "Alpha FC",
            away: "Bravo United",
            date: "2026-10-16",
            time: null,
            tz: null,
            status: "finished",
            homeScore: 2,
            awayScore: 1,
            quote: "Alpha FC 2-1 Bravo United",
          },
        ],
      }),
      JSON.stringify({
        matches: [
          {
            source: 1,
            home: "Alpha FC",
            away: "Bravo United",
            date: "2026-10-16",
            time: null,
            tz: null,
            status: "finished",
            homeScore: 2,
            awayScore: 1,
            quote: "Alpha FC 2-1 Bravo United",
          },
        ],
      }),
    ];
    let calls = 0;
    const inserted: unknown[] = [];
    const records: { ok: boolean; meta: Record<string, unknown> }[] = [];
    // Pages under 300 characters are discarded as unreadable, so pad the fixture past that.
    const long = `UEFA Champions League results. Friday 16 October 2026. Alpha FC 2-1 Bravo United. ${"Match report and final score. ".repeat(12)}`;
    const deps = {
      search: {
        name: "fake",
        search: async () => [
          {
            url: "https://www.uefa.com/uefachampionsleague/news/results",
            title: "Official",
            excerpt: long,
            publishedAt: null,
          },
          {
            url: "https://www.theguardian.com/football/results",
            title: "Guardian",
            excerpt: long,
            publishedAt: null,
          },
          {
            url: "https://www.cbssports.com/soccer/results",
            title: "CBS",
            excerpt: long,
            publishedAt: null,
          },
        ],
      },
      extract: {
        name: "fake",
        extract: async (url: string) => ({ markdown: long + url }),
      },
      llm: {
        name: "fake",
        generate: async () => ({
          text: replies[Math.min(calls++, replies.length - 1)]!,
          model: "parallel-low",
        }),
      },
      models: ["parallel-low"],
      now: () => new Date("2026-11-28T02:00:00Z"),
      store: {
        statuses: async (): Promise<SyncStatusRow[]> => [],
        latestFinished: async () => new Map(),
        knownTeams: async () => ["Alpha FC", "Bravo United"],
        completedCounts: async () => new Map(),
        replaceStandings: async () => 0,
        insertHistory: async (rows: unknown[]) => {
          inserted.push(...rows);
          return rows.length;
        },
        record: async (
          _job: string,
          _scope: string,
          ok: boolean,
          _error: string | null,
          meta: Record<string, unknown>,
        ) => {
          records.push({ ok, meta });
        },
      },
    };
    const report = await runTablesSync(deps as never, { job: "season", only: ["ucl"], maxJobs: 1 });
    expect(calls).toBe(4);
    expect(report.ran[0]?.ok).toBe(true);
    expect(inserted).toHaveLength(1);
    expect(records.at(-1)?.ok).toBe(true);
    // Exact archive pages are read ahead of search hits; the window ends 42 days before today.
    expect(records.at(-1)?.meta["sources"]).toEqual(["uefa.com", "flashscore.com", "bbc.com"]);
  });
});

describe("official standings fallback", () => {
  it("uses two independent full-table sources when the official table is incomplete", () => {
    const teamNames = Array.from(
      { length: 20 },
      (_, index) => `Club ${String.fromCharCode(65 + index)}`,
    );
    const makeRows = (source: number, count: number): RawStandingRow[] =>
      teamNames.slice(0, count).map((team, index) => {
        const won = 20 - index;
        const lost = 20 - won;
        const goalsFor = won * 3;
        const goalsAgainst = lost * 2;
        const position = index + 1;
        const quote = `${position} ${team} 20 ${won} 0 ${lost} ${goalsFor} ${goalsAgainst} ${won * 3}`;
        return {
          source,
          position,
          team,
          played: 20,
          won,
          drawn: 0,
          lost,
          goalsFor,
          goalsAgainst,
          points: won * 3,
          quote,
          tableDate: null,
          tableDateQuote: null,
        };
      });
    const officialRows = makeRows(1, 19);
    const bbcRows = makeRows(2, 20);
    const skyRows = makeRows(3, 20);
    const official = page(
      "premierleague.com",
      "official",
      1,
      officialRows.map((row) => row.quote),
    );
    const bbc = page(
      "bbc.com",
      "trusted",
      2,
      bbcRows.map((row) => row.quote),
    );
    const sky = page(
      "skysports.com",
      "trusted",
      3,
      skyRows.map((row) => row.quote),
    );

    const validation = validateTables(
      [...officialRows, ...bbcRows, ...skyRows],
      [official, bbc, sky],
      20,
      teamNames,
    );
    expect(validation.rejected).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: 1,
          reason: "team_count_19_expected_20",
        }),
      ]),
    );

    const chosen = chooseTables(validation.tables);
    expect(chosen).toHaveLength(1);
    expect(chosen[0]?.supportingDomains.sort()).toEqual(["bbc.com", "skysports.com"]);
  });
});

describe("empty historical windows", () => {
  it("marks a week with only out-of-window results as complete without a redundant secondary read", async () => {
    const pageText = `UEFA Champions League historical results. Alpha FC 2-1 Bravo United. ${"Match report and final score. ".repeat(20)}`;
    const answer = JSON.stringify({
      matches: [
        {
          source: 1,
          home: "Alpha FC",
          away: "Bravo United",
          date: "2026-10-20",
          time: null,
          tz: null,
          status: "finished",
          homeScore: 2,
          awayScore: 1,
          quote: "Alpha FC 2-1 Bravo United",
        },
      ],
    });
    let calls = 0;
    const records: { ok: boolean; meta: Record<string, unknown> }[] = [];
    const deps = {
      search: {
        name: "fake",
        search: async () => [
          {
            url: "https://www.uefa.com/uefachampionsleague/news/results",
            title: "Official UEFA results",
            excerpt: pageText,
            publishedAt: null,
          },
        ],
      },
      extract: { name: "fake", extract: async () => ({ markdown: pageText }) },
      llm: {
        name: "fake",
        generate: async () => {
          calls += 1;
          return { text: answer, model: "m" };
        },
      },
      models: DEFAULT_PFIE_MODELS.slice(0, 1),
      now: () => new Date("2026-11-28T02:00:00Z"),
      store: {
        statuses: async (): Promise<SyncStatusRow[]> => [],
        latestFinished: async () => new Map(),
        knownTeams: async () => ["Alpha FC", "Bravo United"],
        completedCounts: async () => new Map(),
        replaceStandings: async () => 0,
        insertHistory: async () => 0,
        record: async (
          _job: string,
          _scope: string,
          ok: boolean,
          _error: string | null,
          meta: Record<string, unknown>,
        ) => {
          records.push({ ok, meta });
        },
      },
    };
    const report = await runTablesSync(deps as never, { job: "season", only: ["ucl"], maxJobs: 1 });
    expect(calls).toBe(1);
    expect(report.ran[0]?.ok).toBe(true);
    expect(records.at(-1)?.ok).toBe(true);
    expect(records.at(-1)?.meta["noMatchesInWindow"]).toBe(true);
  });
});

describe("verified standings record corrections", () => {
  it("allows a corroborated W/D/L correction when played count is unchanged and the new points total is valid", () => {
    const previous = [
      {
        team: "Genoa",
        position: 10,
        played: 12,
        won: 4,
        drawn: 1,
        lost: 7,
        goalsFor: 13,
        goalsAgainst: 16,
        points: 13,
      },
    ];
    const corrected = [
      {
        team: "Genoa",
        position: 10,
        played: 12,
        won: 5,
        drawn: 1,
        lost: 6,
        goalsFor: 13,
        goalsAgainst: 16,
        points: 16,
      },
    ];
    expect(tableRegression(corrected, previous)).toBe("won_changed_without_new_matches_Genoa");
    expect(tableRegression(corrected, previous, false, [], false, true)).toBeNull();
  });
});

describe("deterministic standings parser with combined goal totals", () => {
  it("parses a full table whose source combines goals for and against", () => {
    const markdown = [
      "| # | Club | P | W | D | L | Goals | GD | Pts |",
      "|---|---|---:|---:|---:|---:|---:|---:|---:|",
      "| 1 | Middlesbrough | 18 | 10 | 5 | 3 | 34:22 | +12 | 35 |",
      "| 2 | Stoke City | 17 | 11 | 2 | 4 | 27:19 | +8 | 35 |",
      "| 3 | Wolves | 17 | 10 | 4 | 3 | 31:19 | +12 | 34 |",
      "| 4 | Birmingham City | 17 | 9 | 5 | 3 | 30:15 | +15 | 32 |",
    ].join("\n");
    const rows = parseStandingsMarkdown(markdown, 1);
    expect(rows).toHaveLength(4);
    expect(rows?.[0]).toMatchObject({
      team: "Middlesbrough",
      goalsFor: 34,
      goalsAgainst: 22,
      points: 35,
    });
  });
});

describe("plain-text standings source parsing", () => {
  it("parses combined GF:GA columns from a complete plain-text table", () => {
    const plain = [
      "# Club P W D L Goals GD Pts",
      "1 Middlesbrough 18 10 5 3 34:22 +12 35",
      "2 Stoke City 17 11 2 4 27:19 +8 35",
      "3 Wolves 17 10 4 3 31:19 +12 34",
      "4 Birmingham City 17 9 5 3 30:15 +15 32",
    ].join("\n");
    const rows = parseStandingsMarkdown(plain, 3);
    expect(rows).toHaveLength(4);
    expect(rows?.[0]).toMatchObject({
      team: "Middlesbrough",
      played: 18,
      goalsFor: 34,
      goalsAgainst: 22,
      points: 35,
    });
  });

  it("extracts a fresh source-page update date when the page omits the year", () => {
    expect(
      extractStandingsTableDate(
        "Last updated: 27 November, 8:00pm",
        new Date("2026-11-28T11:00:00Z"),
      ),
    ).toEqual({
      date: "2026-11-27",
      quote: "Last updated: 27 November, 8:00pm",
    });
  });

  it("extracts ISO update dates", () => {
    expect(
      extractStandingsTableDate("Updated 2026-11-28", new Date("2026-11-28T11:00:00Z"))?.date,
    ).toBe("2026-11-28");
  });
});

describe("source-specific standings formatting", () => {
  it("normalises strike-through markup around combined goal separators", () => {
    const source = [
      "| # | Club | P | W | D | L | Goals | GD | Pts |",
      "|---|---|---:|---:|---:|---:|---:|---:|---:|",
      "| 1 | Middlesbrough | 18 | 10 | 5 | 3 | 34~~:~~22 | +12 | 35 |",
      "| 2 | Stoke City | 17 | 11 | 2 | 4 | 27~~:~~19 | +8 | 35 |",
      "| 3 | Wolves | 17 | 10 | 4 | 3 | 31~~:~~19 | +12 | 34 |",
      "| 4 | Birmingham City | 17 | 9 | 5 | 3 | 30~~:~~15 | +15 | 32 |",
    ].join("\n");
    expect(parseStandingsMarkdown(source, 3)?.[0]).toMatchObject({
      goalsFor: 34,
      goalsAgainst: 22,
    });
  });

  it("recognises ordinal dates on source pages", () => {
    expect(
      extractStandingsTableDate(
        "Last Updated 27th November 2026 at 21:53",
        new Date("2026-11-28T11:00:00Z"),
      )?.date,
    ).toBe("2026-11-27");
  });
});

describe("ranked source tables with separate team and position cells", () => {
  it("parses Sky Sports style tables where rank is an extra first data cell", () => {
    const sky = [
      "| Team | Pl | W | D | L | F | A | GD | Pts |",
      "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
      "| 1 | Middlesbrough | 18 | 10 | 5 | 3 | 34 | 22 | +12 | 35 |",
      "| 2 | Stoke City | 17 | 11 | 2 | 4 | 27 | 19 | +8 | 35 |",
      "| 3 | Wolverhampton Wanderers | 17 | 10 | 4 | 3 | 31 | 19 | +12 | 34 |",
      "| 4 | Birmingham City | 17 | 9 | 5 | 3 | 30 | 15 | +15 | 32 |",
    ].join("\n");
    const rows = parseStandingsMarkdown(sky, 2);
    expect(rows).toHaveLength(4);
    expect(rows?.[0]).toMatchObject({
      position: 1,
      team: "Middlesbrough",
      played: 18,
      goalsFor: 34,
      goalsAgainst: 22,
      points: 35,
    });
  });
});

describe("plain-text live standings source layouts", () => {
  it("parses Sky Sports rows with a leading rank and separate team column", () => {
    const plain = [
      "Team Pl W D L F A GD Pts",
      "1 Middlesbrough 18 10 5 3 34 22 +12 35",
      "2 Stoke City 17 11 2 4 27 19 +8 35",
      "3 Wolverhampton Wanderers 17 10 4 3 31 19 +12 34",
      "4 Birmingham City 17 9 5 3 30 15 +15 32",
    ].join("\n");
    expect(parseStandingsMarkdown(plain, 2)?.[0]).toMatchObject({
      position: 1,
      team: "Middlesbrough",
      goalsFor: 34,
      goalsAgainst: 22,
      points: 35,
    });
  });

  it("strips strike-through wrappers from plain-text combined goal totals", () => {
    const plain = [
      "# Club P W D L Goals GD Pts",
      "1 Middlesbrough 18 10 5 3 34~~:~~22 +12 35",
      "2 Stoke City 17 11 2 4 27~~:~~19 +8 35",
      "3 Wolves 17 10 4 3 31~~:~~19 +12 34",
      "4 Birmingham City 17 9 5 3 30~~:~~15 +15 32",
    ].join("\n");
    expect(parseStandingsMarkdown(plain, 3)?.[0]).toMatchObject({ goalsFor: 34, goalsAgainst: 22 });
  });
});

describe("official standings extraction layouts", () => {
  it("reconstructs La Liga rows when crest codes and club names occupy separate cells", () => {
    const knownTeams = ["Real Madrid", "Barcelona", "Atletico Madrid", "Girona"];
    const source = [
      "| Pos | Team | P | W | D | L | GF | GA | GD | Pts |",
      "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|",
      "| 1 | RMA | Real Madrid | 15 | 12 | 2 | 1 | 35 | 10 | 25 | 38 |",
      "| 2 | BAR | Barcelona | 15 | 11 | 3 | 1 | 33 | 12 | 21 | 36 |",
      "| 3 | ATM | Atletico Madrid | 15 | 10 | 3 | 2 | 28 | 11 | 17 | 33 |",
      "| 4 | GIR | Girona | 15 | 9 | 4 | 2 | 30 | 15 | 15 | 31 |",
    ].join("\n");
    const rows = parseStandingsMarkdown(source, 1, knownTeams);
    expect(rows).toHaveLength(4);
    expect(rows?.[0]).toMatchObject({
      position: 1,
      team: "Real Madrid",
      played: 15,
      won: 12,
      drawn: 2,
      lost: 1,
      goalsFor: 35,
      goalsAgainst: 10,
      points: 38,
    });
  });

  it("handles intervening badge cells and point deductions in vertical official tables", () => {
    const knownTeams = ["Bayern Munich", "Union Berlin", "Borussia Dortmund", "RB Leipzig"];
    const source = [
      "Position",
      "Team",
      "Played",
      "Won",
      "Drawn",
      "Lost",
      "GF",
      "GA",
      "GD",
      "Pts",
      "1",
      "TEAM BADGE",
      "Bayern München",
      "10",
      "8",
      "1",
      "1",
      "20",
      "5",
      "15",
      "24",
      "2",
      "TEAM BADGE",
      "1. FC Union Berlin",
      "10",
      "6",
      "2",
      "2",
      "18",
      "10",
      "8",
      "20",
      "3",
      "TEAM BADGE",
      "Borussia Dortmund",
      "10",
      "5",
      "3",
      "2",
      "17",
      "11",
      "6",
      "18",
      "4",
      "TEAM BADGE",
      "RB Leipzig",
      "10",
      "4",
      "2",
      "4",
      "15",
      "13",
      "2",
      "14",
    ].join("\n");
    const rows = parseStandingsMarkdown(source, 1, knownTeams);
    expect(rows).toHaveLength(4);
    expect(rows?.[0]).toMatchObject({ position: 1, team: "Bayern Munich", points: 24 });
  });

  it("reconstructs complete rows from one-cell-per-line official table text", () => {
    const knownTeams = ["Arsenal", "Aston Villa", "Chelsea", "Liverpool"];
    const source = [
      "Position",
      "Team",
      "Played",
      "Won",
      "Drawn",
      "Lost",
      "GF",
      "GA",
      "GD",
      "Pts",
      "1",
      "Arsenal",
      "10",
      "7",
      "2",
      "1",
      "20",
      "8",
      "12",
      "23",
      "2",
      "Aston Villa",
      "10",
      "6",
      "2",
      "2",
      "18",
      "10",
      "8",
      "20",
      "3",
      "Chelsea",
      "10",
      "5",
      "3",
      "2",
      "17",
      "11",
      "6",
      "18",
      "4",
      "Liverpool",
      "10",
      "5",
      "2",
      "3",
      "16",
      "12",
      "4",
      "17",
    ].join("\n");
    const rows = parseStandingsMarkdown(source, 1, knownTeams);
    expect(rows).toHaveLength(4);
    expect(rows?.[0]).toMatchObject({
      position: 1,
      team: "Arsenal",
      played: 10,
      won: 7,
      drawn: 2,
      lost: 1,
      goalsFor: 20,
      goalsAgainst: 8,
      points: 23,
    });
    expect(rows?.[0]?.quote).toContain("Arsenal");
  });
});

describe("flattened Parallel Extract standings payloads", () => {
  it("parses flattened Sky Sports rows with badge labels and escaped goal differences", () => {
    const flat =
      "EFL Championship Table Last updated: 27 November, 9:37pm Position Team Team Pl Played W Won D Drawn L Lost F Goals For A Goals Against GD Goal Difference Pts Points --- --- --- --- --- --- --- --- --- --- 1 Team Badge Middlesbrough 18 10 5 3 34 22 \\+12 35 2 Team Badge Stoke City 17 11 2 4 27 19 \\+8 35 3 Team Badge Wolverhampton Wanderers 17 10 4 3 31 19 \\+12 34 4 Team Badge Birmingham City 17 9 5 3 30 15 \\+15 32";
    const rows = parseStandingsMarkdown(flat, 2);
    expect(rows).toHaveLength(4);
    expect(rows?.[0]).toMatchObject({
      team: "Middlesbrough",
      played: 18,
      goalsFor: 34,
      goalsAgainst: 22,
      points: 35,
    });
    expect(rows?.[2]?.team).toBe("Wolverhampton Wanderers");
  });

  it("parses flattened Stat-Football combined goals with strike-through wrappers", () => {
    const flat =
      "EFL Championship table 2026/27 season updated 2026-11-28 Overall Home Away The EFL Championship table covers 24 clubs over 18 matches each. Points run three for a win and one for a draw. Club P W D L Goals GD Pts --- --- --- --- --- --- --- 1 Middlesbrough 18 10 5 3 34 ~~:~~ 22 \\+12 35 2 Stoke City 17 11 2 4 27 ~~:~~ 19 \\+8 35 3 Wolverhampton Wanderers 17 10 4 3 31 ~~:~~ 19 \\+12 34 4 Birmingham City 17 9 5 3 30 ~~:~~ 15 \\+15 32 Top of the table";
    const rows = parseStandingsMarkdown(flat, 3);
    expect(rows).toHaveLength(4);
    expect(rows?.[0]).toMatchObject({
      team: "Middlesbrough",
      goalsFor: 34,
      goalsAgainst: 22,
      points: 35,
    });
  });
});

describe("standings source group normalisation", () => {
  it("normalises arbitrary source labels for single-table competitions", () => {
    expect(normaliseStandingsGroup("overall", "EFL Championship", false)).toBe("EFL Championship");
    expect(normaliseStandingsGroup("EFL Championship", "EFL Championship", false)).toBe(
      "EFL Championship",
    );
  });
  it("preserves named groups for multi-group competitions", () => {
    expect(normaliseStandingsGroup("Group A", "CAF Confederation Cup", true)).toBe("Group A");
  });
});

describe("standings corroboration fallbacks", () => {
  it("parses ESPN's current La Liga API table and corroborates it with Sky Sports", () => {
    const knownTeams = ["FC Barcelona", "Atlético de Madrid", "Real Madrid", "Real Betis"];
    const espnSource = page("espn.com", "trusted", 1, [
      "POS | TEAM | P | W | D | L | GF | GA | PTS",
      "1 | Barcelona | 14 | 13 | 0 | 1 | 56 | 16 | 39",
      "2 | Atlético Madrid | 14 | 11 | 1 | 2 | 29 | 12 | 34",
      "3 | Real Madrid | 14 | 11 | 0 | 3 | 34 | 13 | 33",
      "4 | Real Betis | 14 | 8 | 3 | 3 | 21 | 17 | 27",
    ]);
    const espnRows = parseStandingsMarkdown(espnSource.text, 1, knownTeams);
    expect(espnRows).toHaveLength(4);

    const skyRows: RawStandingRow[] = [
      {
        source: 2,
        position: 1,
        team: "FC Barcelona",
        played: 14,
        won: 13,
        drawn: 0,
        lost: 1,
        goalsFor: 56,
        goalsAgainst: 16,
        points: 39,
        quote: "FC Barcelona 14 13 0 1 56 16 39",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 2,
        position: 2,
        team: "ATM Atlético de Madrid",
        played: 14,
        won: 11,
        drawn: 1,
        lost: 2,
        goalsFor: 29,
        goalsAgainst: 12,
        points: 34,
        quote: "ATM Atlético de Madrid 14 11 1 2 29 12 34",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 2,
        position: 3,
        team: "Real Madrid",
        played: 14,
        won: 11,
        drawn: 0,
        lost: 3,
        goalsFor: 34,
        goalsAgainst: 13,
        points: 33,
        quote: "Real Madrid 14 11 0 3 34 13 33",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 2,
        position: 4,
        team: "BET Real Betis",
        played: 14,
        won: 8,
        drawn: 3,
        lost: 3,
        goalsFor: 21,
        goalsAgainst: 17,
        points: 27,
        quote: "BET Real Betis 14 8 3 3 21 17 27",
        tableDate: null,
        tableDateQuote: null,
      },
    ];
    const skySource = page(
      "skysports.com",
      "trusted",
      2,
      skyRows.map((row) => row.quote),
    );
    const validation = validateTables(
      [...(espnRows ?? []), ...skyRows],
      [espnSource, skySource],
      4,
      knownTeams,
    );
    expect(validation.rejected).toEqual([]);
    expect(chooseTables(validation.tables)?.[0]?.supportingDomains.sort()).toEqual([
      "espn.com",
      "skysports.com",
    ]);
  });

  it("reconciles DFB and Sky Sports Bundesliga aliases without weakening row evidence", () => {
    const knownTeams = ["Hamburger SV", "1. FC Köln", "Bayern Munich", "Union Berlin"];
    const dfbRows: RawStandingRow[] = [
      {
        source: 1,
        position: 1,
        team: "Bayern Munich",
        played: 10,
        won: 8,
        drawn: 1,
        lost: 1,
        goalsFor: 20,
        goalsAgainst: 5,
        points: 25,
        quote: "Bayern Munich 10 8 1 1 20 5 25",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 1,
        position: 2,
        team: "1. FC Union Berlin",
        played: 10,
        won: 6,
        drawn: 2,
        lost: 2,
        goalsFor: 18,
        goalsAgainst: 10,
        points: 20,
        quote: "1. FC Union Berlin 10 6 2 2 18 10 20",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 1,
        position: 3,
        team: "Hamburger SV",
        played: 10,
        won: 5,
        drawn: 2,
        lost: 3,
        goalsFor: 17,
        goalsAgainst: 12,
        points: 17,
        quote: "Hamburger SV 10 5 2 3 17 12 17",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 1,
        position: 4,
        team: "1. FC Köln",
        played: 10,
        won: 4,
        drawn: 3,
        lost: 3,
        goalsFor: 16,
        goalsAgainst: 13,
        points: 15,
        quote: "1. FC Köln 10 4 3 3 16 13 15",
        tableDate: null,
        tableDateQuote: null,
      },
    ];
    const skyRows: RawStandingRow[] = [
      {
        source: 2,
        position: 1,
        team: "Bayern Munich",
        played: 10,
        won: 8,
        drawn: 1,
        lost: 1,
        goalsFor: 20,
        goalsAgainst: 5,
        points: 25,
        quote: "Bayern Munich 10 8 1 1 20 5 25",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 2,
        position: 2,
        team: "Union Berlin",
        played: 10,
        won: 6,
        drawn: 2,
        lost: 2,
        goalsFor: 18,
        goalsAgainst: 10,
        points: 20,
        quote: "Union Berlin 10 6 2 2 18 10 20",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 2,
        position: 3,
        team: "Hamburg",
        played: 10,
        won: 5,
        drawn: 2,
        lost: 3,
        goalsFor: 17,
        goalsAgainst: 12,
        points: 17,
        quote: "Hamburg 10 5 2 3 17 12 17",
        tableDate: null,
        tableDateQuote: null,
      },
      {
        source: 2,
        position: 4,
        team: "Cologne",
        played: 10,
        won: 4,
        drawn: 3,
        lost: 3,
        goalsFor: 16,
        goalsAgainst: 13,
        points: 15,
        quote: "Cologne 10 4 3 3 16 13 15",
        tableDate: null,
        tableDateQuote: null,
      },
    ];
    const dfbSource = page(
      "datencenter.dfb.de",
      "official",
      1,
      dfbRows.map((row) => row.quote),
    );
    const skySource = page(
      "skysports.com",
      "trusted",
      2,
      skyRows.map((row) => row.quote),
    );
    const validation = validateTables(
      [...dfbRows, ...skyRows],
      [dfbSource, skySource],
      4,
      knownTeams,
    );
    expect(validation.rejected).toEqual([]);
    expect(chooseTables(validation.tables)?.[0]?.supportingDomains.sort()).toEqual([
      "datencenter.dfb.de",
      "skysports.com",
    ]);
  });
});

describe("standings table-date evidence", () => {
  it("checks an explicit table-date quote against the normalized source text", () => {
    const knownTeams = ["Arsenal", "Chelsea", "Liverpool", "Manchester City"];
    const dateQuote = "Last updated 29 November 2026";
    const rows: RawStandingRow[] = [
      {
        source: 1,
        position: 1,
        team: "Arsenal",
        played: 10,
        won: 7,
        drawn: 2,
        lost: 1,
        goalsFor: 20,
        goalsAgainst: 8,
        points: 23,
        quote: "Arsenal 10 7 2 1 20 8 23",
        tableDate: "2026-11-29",
        tableDateQuote: dateQuote,
      },
      {
        source: 1,
        position: 2,
        team: "Chelsea",
        played: 10,
        won: 6,
        drawn: 3,
        lost: 1,
        goalsFor: 18,
        goalsAgainst: 9,
        points: 21,
        quote: "Chelsea 10 6 3 1 18 9 21",
        tableDate: "2026-11-29",
        tableDateQuote: dateQuote,
      },
      {
        source: 1,
        position: 3,
        team: "Liverpool",
        played: 10,
        won: 6,
        drawn: 2,
        lost: 2,
        goalsFor: 17,
        goalsAgainst: 10,
        points: 20,
        quote: "Liverpool 10 6 2 2 17 10 20",
        tableDate: "2026-11-29",
        tableDateQuote: dateQuote,
      },
      {
        source: 1,
        position: 4,
        team: "Manchester City",
        played: 10,
        won: 6,
        drawn: 1,
        lost: 3,
        goalsFor: 19,
        goalsAgainst: 12,
        points: 19,
        quote: "Manchester City 10 6 1 3 19 12 19",
        tableDate: "2026-11-29",
        tableDateQuote: dateQuote,
      },
    ];
    const source = page("skysports.com", "trusted", 1, [
      dateQuote,
      ...rows.map((row) => row.quote),
    ]);

    const validation = validateTables(
      rows,
      [source],
      4,
      knownTeams,
      new Date("2026-11-29T12:00:00.000Z"),
    );

    expect(validation.rejected).toEqual([]);
    expect(validation.tables).toHaveLength(1);
    expect(validation.tables[0]?.tableDate).toBe("2026-11-29");
  });
});

describe("parseStandings optional fields", () => {
  const row = (over: Record<string, unknown> = {}) => ({
    source: 1,
    position: 1,
    team: "Arsenal",
    played: 10,
    won: 8,
    drawn: 1,
    lost: 1,
    goalsFor: 22,
    goalsAgainst: 6,
    points: 25,
    quote: "1 Arsenal 10 8 1 1 22 6 25",
    group: "",
    tableDate: "",
    tableDateQuote: "",
    ...over,
  });
  const answer = (rows: unknown[]) => JSON.stringify({ rows });

  it("keeps the table when the model fills unprinted optional fields with empty strings", () => {
    const rows = parseStandings(answer([row(), row({ position: 2, team: "Chelsea" })]));
    expect(rows).toHaveLength(2);
    expect(rows?.[0]).toMatchObject({ group: null, tableDate: null, tableDateQuote: null });
  });

  it("drops a date that is malformed or has no quote, and keeps the rows", () => {
    expect(
      parseStandings(answer([row({ tableDate: "12 Dec", tableDateQuote: "12 Dec" })]))?.[0],
    ).toMatchObject({
      tableDate: null,
      tableDateQuote: null,
    });
    expect(
      parseStandings(answer([row({ tableDate: "2026-12-12", tableDateQuote: "" })]))?.[0],
    ).toMatchObject({
      tableDate: null,
      tableDateQuote: null,
    });
  });

  it("keeps a valid quoted date", () => {
    expect(
      parseStandings(
        answer([row({ tableDate: "2026-12-12", tableDateQuote: "Updated 12 Dec 2026" })]),
      )?.[0],
    ).toMatchObject({ tableDate: "2026-12-12", tableDateQuote: "Updated 12 Dec 2026" });
  });

  it("still rejects a payload whose numbers are invalid", () => {
    expect(parseStandings(answer([row({ played: "ten" })]))).toBeNull();
    expect(parseStandings("not json")).toBeNull();
  });

  it("explains why a payload was refused", () => {
    expect(describeStandingsParseFailure("not json")).toBe("not_json");
    expect(describeStandingsParseFailure(answer([row({ played: "ten" })]))).toBe(
      "schema_rows.0.played",
    );
    expect(describeStandingsParseFailure("")).toBe("empty");
  });
});

describe("12 Dec 2026 table faults", () => {
  const read = (name: string) =>
    cleanStandingsMarkdown(
      readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"),
    );
  const at = new Date("2026-12-12T19:00:00Z");
  const source = (domain: string, text: string) =>
    ({ index: 1, domain, url: `https://${domain}`, tier: "official", text }) as PfieSource;

  it("validates the official Bundesliga page, whose clubs carry numbers (Bayer 04, Mainz 05, Paderborn 07)", () => {
    const known = [
      "1. FC Köln",
      "1. FC Union Berlin",
      "1. FSV Mainz 05",
      "Bayer 04 Leverkusen",
      "Bayern Munich",
      "Borussia Dortmund",
      "Borussia Mönchengladbach",
      "Eintracht Frankfurt",
      "FC Augsburg",
      "FC Schalke 04",
      "Hamburger SV",
      "RB Leipzig",
      "SC Paderborn 07",
      "Sport-Club Freiburg",
      "SV Elversberg",
      "SV Werder Bremen",
      "TSG Hoffenheim",
      "VfB Stuttgart",
    ];
    const text = read("bundesliga-official-table.md");
    const rows = parseStandingsMarkdown(text, 1, known)!;
    expect(rows).toHaveLength(18);
    expect(rows.find((r) => r.position === 12)!.team).toBe("1. FSV Mainz 05");
    expect(rows.find((r) => r.position === 11)!.team).toBe("1. FC Köln");
    const result = validateTables(rows, [source("bundesliga.com", text)], 18, known, at);
    expect(result.rejected).toEqual([]);
    expect(result.tables).toHaveLength(1);
  });

  it('matches ESPN\'s plain "Deportivo" to the stored "Dépor"', () => {
    const known = ["Dépor", "Alavés", "Real Madrid"];
    const text = read("laliga-espn-table.md");
    const rows = parseStandingsMarkdown(text, 1, known)!;
    const result = validateTables(rows, [source("espn.com", text)], 20, known, at);
    expect(result.rejected.map((r) => r.reason)).not.toContain("team_not_on_page_Dépor");
    expect(normaliseTeam("Deportivo")).toBe(normaliseTeam("Dépor"));
    expect(normaliseTeam("Deportivo Alavés")).not.toBe(normaliseTeam("Deportivo"));
  });

  it("treats numbered German prefixes and short forms as one club", () => {
    expect(normaliseTeam("1. FSV Mainz 05")).toBe(normaliseTeam("Mainz"));
    expect(normaliseTeam("FSV Mainz 05")).toBe(normaliseTeam("Mainz 05"));
    expect(normaliseTeam("1. FC Union Berlin")).toBe(normaliseTeam("Union Berlin"));
  });

  it("keeps LaLiga crest codes out of stored names, and only for La Liga", () => {
    const rows = parseStandingsMarkdown(
      [
        "| Pos | Team | P | W | D | L | GF | GA | GD | Pts |",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|",
        "| 1 | RMA | Real Madrid | 15 | 12 | 2 | 1 | 35 | 10 | 25 | 38 |",
        "| 2 | BAR | Barcelona | 15 | 11 | 3 | 1 | 33 | 12 | 21 | 36 |",
        "| 3 | ATM | Atletico Madrid | 15 | 10 | 3 | 2 | 28 | 11 | 17 | 33 |",
        "| 4 | GIR | Girona | 15 | 9 | 4 | 2 | 30 | 15 | 15 | 31 |",
      ].join("\n"),
      1,
    );
    expect(rows?.[2]?.team).toBe("Atletico Madrid");
    expect(displayTeamName("La Liga", "ATM Atlético de Madrid")).toBe("Atlético de Madrid");
    expect(displayTeamName("La Liga", "RAC R. Racing Club")).toBe("R. Racing Club");
    expect(displayTeamName("La Liga", "CA Osasuna")).toBe("CA Osasuna");
    expect(displayTeamName("UEFA Champions League", "AEK Athens")).toBe("AEK Athens");
  });

  it("strips accents when deriving CAF group keys", () => {
    const rows = buildCafGroupStandings([
      {
        home: "Réal Bamako",
        away: "USM Alger",
        kickoffAt: "2026-11-28T15:00:00Z",
        homeScore: 1,
        awayScore: 0,
      },
    ]);
    expect(rows.find((r) => r.team === "Real Bamako")).toMatchObject({
      played: 1,
      won: 1,
      points: 3,
    });
  });

  it("names the wrong ranks when positions are not 1..n", () => {
    const text = read("bundesliga-official-table.md");
    const rows = parseStandingsMarkdown(text, 1)!.map((r) =>
      r.position === 9 ? { ...r, position: 8 } : r,
    );
    const reasons = validateTables(rows, [source("bundesliga.com", text)], 18, [], at).rejected.map(
      (r) => r.reason,
    );
    expect(reasons).toContain("positions_not_1_to_n:dup_8:missing_9");
  });
});
