import { describe, expect, it } from "vitest";

import type { UpcomingFixture } from "@/lib/fixtures";

import { inLeague, leaguesWithFixtures, openForMember, upNextIds } from "./matchday-marquee";

const now = new Date("2026-12-26T10:00:00Z");
const f = (
  id: string,
  competition: string,
  kickoff_at: string,
  over: Partial<UpcomingFixture> = {},
): UpcomingFixture => ({
  id,
  sport: "soccer",
  competition,
  home: `${id} home`,
  away: `${id} away`,
  kickoff_at,
  status: "scheduled",
  ...over,
});

const fixtures = [
  f("jpl", "Belgian Pro League", "2026-12-26T12:30:00Z"),
  f("epl-1", "Premier League", "2026-12-26T12:30:00Z"),
  f("epl-2", "Premier League", "2026-12-26T15:00:00Z"),
  f("psl", "Betway Premiership", "2027-01-05T17:30:00Z"),
  f("started", "La Liga", "2026-12-26T09:59:00Z"),
  f("live", "Serie A", "2026-12-26T12:00:00Z", { status: "live" }),
  f("rugby", "United Rugby Championship", "2026-12-26T12:00:00Z", { sport: "rugby" }),
  f("unknown", "Some Other League", "2026-12-26T12:00:00Z"),
];
const open = (at: Date, picked: string[] = []) =>
  openForMember(fixtures, at, new Set(picked)).map((x) => x.id);
const leagues = (at: Date, picked: string[] = []) =>
  leaguesWithFixtures(openForMember(fixtures, at, new Set(picked)), at).map((l) => l.key);

describe("matchday marquee", () => {
  it("keeps only matches that can still be picked, the bigger league first when they start together", () => {
    expect(open(now)).toEqual(["epl-1", "jpl", "epl-2", "psl"]);
  });

  it("shows only leagues with an open match, Betway Premiership first", () => {
    expect(leagues(now)).toEqual(["psl", "epl", "belgian-pro"]);
  });

  it("moves a league to its next match once a pick is locked", () => {
    expect(open(now, ["epl-1"])).toEqual(["jpl", "epl-2", "psl"]);
    expect(leagues(now, ["epl-1"])).toContain("epl");
  });

  it("hides a league once every match in it is picked", () => {
    expect(leagues(now, ["epl-1", "epl-2"])).toEqual(["psl", "belgian-pro"]);
  });

  it("moves on when picks close at kick-off", () => {
    const kickOff = new Date("2026-12-26T12:30:00Z");
    expect(open(kickOff)).toEqual(["epl-2", "psl"]);
    expect(leagues(kickOff)).toEqual(["psl", "epl"]);
  });

  it("is empty when nothing is open", () => {
    const later = new Date("2027-02-01T00:00:00Z");
    expect(open(later)).toEqual([]);
    expect(leagues(later)).toEqual([]);
  });

  it("asks for the odds of the first two matches of every tab, once each", () => {
    const ranked = openForMember(fixtures, now, new Set());
    expect(upNextIds(ranked, leaguesWithFixtures(ranked, now))).toEqual([
      "epl-1",
      "jpl",
      "psl",
      "epl-2",
    ]);
    expect(inLeague(ranked[0]!, "epl")).toBe(true);
    expect(inLeague(ranked[0]!, "psl")).toBe(false);
  });
});
