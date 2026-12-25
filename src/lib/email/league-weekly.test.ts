import { describe, expect, it } from "vitest";

import { leagueWeeklyEmail, leagueWeeklyHeading, type LeagueWeekly } from "./league-weekly";

export const SAMPLE: LeagueWeekly = {
  name: "Thabo",
  league: { id: "abc", name: "The Office XI", week: 4 },
  places: [6, 5, 4, 3],
  points: 5,
  best: true,
  exact: "Villa 2-1",
  rows: [
    { place: 1, name: "Lerato", you: false, moved: 0, total: 21 },
    { place: 2, name: "Sipho", you: false, moved: -1, total: 20 },
    { place: 3, name: "Thabo", you: true, moved: 1, total: 19 },
    { place: 4, name: "Anele", you: false, moved: 1, total: 17 },
  ],
  passed: ["Johan"],
  next: { home: "Spurs", away: "Bournemouth", when: "on Saturday at 17:00", picked: false },
  unsubscribeUrl: "https://puntr.co.za/unsubscribe?t=x",
};

describe("weekly league email", () => {
  it("leads with the member's own story", () => {
    expect(leagueWeeklyHeading(SAMPLE)).toBe("You passed Johan. Sipho is next.");
    expect(leagueWeeklyHeading({ ...SAMPLE, passed: [] })).toBe("Up to 3rd. Sipho is next.");
    expect(leagueWeeklyHeading({ ...SAMPLE, passed: [], places: [3, 3] })).toBe(
      "You're 3rd. Sipho is next.",
    );
    expect(leagueWeeklyHeading({ ...SAMPLE, places: [2, 1] })).toBe("You're top of the league.");
  });

  it("carries the helpline, 18+ and unsubscribe, and escapes names", () => {
    const { html, text } = leagueWeeklyEmail({
      ...SAMPLE,
      league: { ...SAMPLE.league, name: "<b>X</b>" },
    });
    for (const body of [html, text]) {
      expect(body).toContain("0800 006 008");
      expect(body).toContain("18+");
      expect(body).toContain("unsubscribe?t=x");
    }
    expect(html).not.toContain("<b>X</b>");
    expect(html).toContain("Pick my score");
    expect(text).not.toMatch(/no prize/i);
  });
});
