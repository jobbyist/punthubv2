import { describe, expect, it } from "vitest";

import type { DirectoryTeam } from "./directory";
import { isPslTeam, snippet, teamDescription, teamFaq, teamJsonLd, teamTitle } from "./seo";

const t = (key: string, vars?: Record<string, unknown>) =>
  `${key}${vars ? ` ${JSON.stringify(vars)}` : ""}`;

const pirates: DirectoryTeam = {
  key: "orlando pirates",
  slug: "orlando-pirates",
  name: "Orlando Pirates",
  sport: "soccer",
  region: "sa",
  competitions: [{ key: "psl", name: "Betway Premiership", phase: "launch" }],
  badge: "https://cdn.example/pirates.png",
  sameAs: "https://www.sofascore.com/football/team/orlando-pirates/7668",
  standing: {
    competitionKey: "psl",
    competition: "Betway Premiership",
    position: 2,
    played: 10,
    won: 9,
    drawn: 1,
    lost: 0,
    goalsFor: 25,
    goalsAgainst: 4,
    points: 28,
    teams: 16,
  },
  nextFixture: {
    id: "f1",
    competition: "Betway Premiership",
    opponent: "Kaizer Chiefs",
    venue: "H",
    kickoffAt: "2026-12-21T13:30:00Z",
  },
  upcoming: 3,
};

describe("team SEO", () => {
  it("uses PSL wording for PSL clubs", () => {
    expect(isPslTeam(pirates)).toBe(true);
    expect(teamTitle(pirates, t)).toContain("seo.titlePsl");
    expect(teamDescription(pirates, t)).toContain("seo.descStandingPsl");
  });

  it("answers the FAQ from verified data", () => {
    const faq = teamFaq(pirates, t);
    expect(faq.map((f) => f.question.split(" ")[0])).toEqual([
      "seo.faq.positionQPsl",
      "seo.faq.nextQ",
      "seo.faq.competitionsQ",
      "seo.faq.predictQ",
    ]);
    expect(faq[1]!.answer).toContain("seo.faq.nextHomeA");
  });

  it("describes the team, its next match and the FAQ in structured data", () => {
    const graph = teamJsonLd(pirates, t, teamFaq(pirates, t), "Teams")["@graph"];
    const types = graph.map((n) => n["@type"]);
    expect(types).toEqual([
      "SportsTeam",
      "SportsEvent",
      "FAQPage",
      "BreadcrumbList",
      "ProfilePage",
    ]);
    const team = graph[0] as Record<string, unknown>;
    expect(team["sameAs"]).toEqual([pirates.sameAs]);
    expect(team["location"]).toEqual({ "@type": "Country", name: "South Africa" });
  });

  it("cuts long descriptions at a word", () => {
    const out = snippet("word ".repeat(60));
    expect(out.length).toBeLessThanOrEqual(158);
    expect(out.endsWith("…")).toBe(true);
  });
});
