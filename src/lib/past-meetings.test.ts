import { describe, expect, it } from "vitest";

import {
  confirmMeetings,
  datePositions,
  pageConfirms,
  pairKey,
  readMeetings,
  scorePassages,
  tally,
  type MeetingPage,
  type PastMeeting,
} from "./past-meetings";

const game: PastMeeting = {
  date: "2025-03-09",
  home: "Spurs",
  away: "Bournemouth",
  homeScore: 2,
  awayScore: 1,
  competition: "Premier League",
};
const page = (domain: string, text: string): MeetingPage => ({
  domain,
  text,
  title: domain,
  url: `https://${domain}/x`,
});

describe("past meetings", () => {
  it("uses one key whichever side is at home", () => {
    expect(pairKey(" Spurs", "Bournemouth ")).toBe("bournemouth|spurs");
    expect(pairKey("Bournemouth", "Spurs")).toBe(pairKey("Spurs", "Bournemouth"));
  });

  it("reads the ways sites print a date", () => {
    for (const d of [
      "2025-03-09",
      "09/03/2025",
      "9.3.25",
      "3/9/2025",
      "9 March 2025",
      "9th Mar 2025",
      "March 9, 2025",
      "Mar 09 2025",
      "9 mars 2025",
      "9 de marzo de 2025",
      "9 maart 2025",
    ])
      expect(datePositions(`Played ${d}.`, "2025-03-09"), d).not.toHaveLength(0);
    expect(datePositions("Played 19 March 2025", "2025-03-09")).toHaveLength(0);
  });

  it("wants the score next to the date, either way round", () => {
    expect(pageConfirms("9 March 2025 Spurs 2-1 Bournemouth", game)).toBe(true);
    expect(pageConfirms("9 March 2025 Bournemouth 1 – 2 Spurs", game)).toBe(true);
    expect(pageConfirms("9 March 2025 Spurs 2-2 Bournemouth", game)).toBe(false);
    expect(pageConfirms(`9 March 2025 ${"x".repeat(400)} 2-1`, game)).toBe(false);
    expect(pageConfirms("9 March 2025 kick-off 12-1", game)).toBe(false);
    expect(pageConfirms("10 March 2025 Spurs 2-1 Bournemouth", game)).toBe(true);
    expect(pageConfirms("12 March 2025 Spurs 2-1 Bournemouth", game)).toBe(false);
  });

  it("shows nothing that only one site prints", () => {
    const text = "9 March 2025 Spurs 2-1 Bournemouth";
    expect(confirmMeetings([game], [page("a.com", text)]).meetings).toHaveLength(0);
    expect(confirmMeetings([game], [page("a.com", text), page("a.com", text)]).meetings).toEqual(
      [],
    );
    expect(
      confirmMeetings([game], [page("espn.com", text), page("espn.co.uk", text)]).meetings,
    ).toEqual([]);
    const both = confirmMeetings([game], [page("a.com", text), page("b.com", text)]);
    expect(both.meetings).toEqual([game]);
    expect(both.sources.map((s) => s.domain)).toEqual(["a.com", "b.com"]);
  });

  it("drops other teams, future games and impossible scores or dates", () => {
    const m = { ...game };
    const read = (over: object) =>
      readMeetings(
        JSON.stringify({ meetings: [{ ...m, ...over }] }),
        "Spurs",
        "Bournemouth",
        "2026-12-24",
      );
    expect(read({})).toEqual([game]);
    expect(read({ home: "Arsenal" })).toEqual([]);
    expect(read({ away: "Spurs" })).toEqual([]);
    expect(read({ date: "2026-12-26" })).toEqual([]);
    expect(read({ date: "2025-02-31" })).toEqual([]);
    expect(read({ homeScore: 2.5 })).toEqual([]);
    expect(readMeetings("not json", "a", "b", "2026-12-24")).toEqual([]);
  });

  it("sends only passages with a score beside a team", () => {
    const filler = "Nothing to see here. ".repeat(60);
    const text = `${filler}9 March 2025 Spurs 2-1 Bournemouth ${filler}Arsenal 3-0 Leeds ${filler}`;
    const part = scorePassages(text, "Spurs", "Bournemouth", 1_800);
    expect(part).toContain("9 March 2025 Spurs 2-1 Bournemouth");
    expect(part).not.toContain("Arsenal");
    expect(part.length).toBeLessThan(400);
    expect(scorePassages(filler, "Spurs", "Bournemouth", 1_800)).toBe("");
  });

  it("counts wins for today's home team wherever the game was", () => {
    const at = { ...game, date: "2024-10-05", home: "Bournemouth", away: "Spurs" };
    expect(tally([game, at, { ...game, date: "2023-01-01", awayScore: 2 }], "Spurs")).toEqual({
      home: 1,
      draw: 1,
      away: 1,
    });
  });
});
