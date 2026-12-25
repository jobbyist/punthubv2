import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  currentWeekStart,
  LEAGUE_BONUS_MIN_MEMBERS,
  LEAGUE_CODE,
  LEAGUE_ERROR_KEYS,
  LEAGUE_LIMIT_EVENTS,
  DEFAULT_LEAGUE_LIMITS,
  leagueErrorKey,
  leagueSizeBucket,
  showsMemberCount,
} from "./leagues-data";
import { flattenStrings } from "./translations";

const load = (code: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", code, "leagues.json"), "utf8"),
    ),
  );

describe("mini-leagues", () => {
  it.each(["en-ZA", "af"])("has %s copy for every error and season key", (code) => {
    const copy = load(code);
    for (const k of LEAGUE_ERROR_KEYS) expect(copy[`errors.${k}`], k).toBeTruthy();
    for (const k of ["ongoing", "festive"]) expect(copy[`season.${k}`], k).toBeTruthy();
  });

  it.each(["en-ZA", "af"])("has %s copy for the league bonus nudge", (code) => {
    const copy = load(code);
    expect(copy["page.bonusOn"]).toBeTruthy();
    expect(copy["page.bonusInvite"]).toContain("{{count}}");
  });

  it("hides the member count until someone other than the captain is in", () => {
    expect([0, 1, 2, 30].map(showsMemberCount)).toEqual([false, false, true, true]);
  });

  it.each(["en-ZA", "af"])("has %s copy for deleting a league and for a new league", (code) => {
    const copy = load(code);
    for (const k of [
      "title",
      "body",
      "open",
      "ask",
      "askBody",
      "linkOff",
      "others_one",
      "others_other",
      "keep",
      "keepYou",
      "bonus",
      "type",
      "confirm",
      "busy",
      "cancel",
      "done",
    ])
      expect(copy[`remove.${k}`], k).toBeTruthy();
    // The lines shown before anyone joins never carry a number of members.
    for (const k of ["page.subNew", "hub.membersNew", "invite.subNew"])
      expect(copy[k], k).not.toMatch(/count|\d/);
  });

  it("unlocks bonuses at 4 members", () => {
    expect(LEAGUE_BONUS_MIN_MEMBERS).toBe(4);
  });

  it("maps database errors to copy keys", () => {
    expect(leagueErrorKey("This league is full")).toBe("full");
    expect(leagueErrorKey("You can be in up to 3 leagues")).toBe("limit");
    expect(leagueErrorKey("limit_memberships")).toBe("limit");
    expect(leagueErrorKey("limit_captained")).toBe("captainLimit");
    expect(leagueErrorKey("limit_daily_create")).toBe("dailyCreate");
    expect(leagueErrorKey("limit_daily_join")).toBe("dailyJoin");
    expect(leagueErrorKey("league_full")).toBe("full");
    expect(leagueErrorKey("Only the captain can do that")).toBe("captain");
    expect(leagueErrorKey("public_league")).toBe("publicLeague");
    expect(leagueErrorKey("festive_closed")).toBe("festiveClosed");
    expect(leagueErrorKey("league_not_found")).toBe("gone");
    expect(leagueErrorKey("AI profiles cannot join private leagues")).toBe("ai");
    expect(leagueErrorKey("Your account is on a break")).toBe("break");
    expect(LEAGUE_ERROR_KEYS).toContain(leagueErrorKey("something unexpected"));
  });

  it("uses the approved default limits until the server answers", () => {
    expect(DEFAULT_LEAGUE_LIMITS).toMatchObject({
      maxMemberships: 10,
      maxCaptained: 5,
      defaultMaxMembers: 100,
      bonusMaxLeagues: 3,
    });
  });

  it("only reports limit errors as limit hits, each with copy", () => {
    for (const k of Object.keys(LEAGUE_LIMIT_EVENTS))
      expect(LEAGUE_ERROR_KEYS as readonly string[]).toContain(k);
  });

  it.each(["en-ZA", "af"])("has %s copy for the limit labels", (code) => {
    const copy = load(code);
    for (const k of ["create.limit", "mine.usage", "page.privacy", "page.bonusCap"])
      expect(copy[k], k).toBeTruthy();
    expect(copy["mine.usage"]).toContain("{{max}}");
  });

  it("buckets league sizes for analytics", () => {
    expect(leagueSizeBucket(1)).toBe("1-3");
    expect(leagueSizeBucket(4)).toBe("4-9");
    expect(leagueSizeBucket(29)).toBe("10-29");
    expect(leagueSizeBucket(99)).toBe("30-99");
    expect(leagueSizeBucket(100)).toBe("100+");
  });

  it("accepts only invite codes without look-alike characters", () => {
    expect(LEAGUE_CODE.test("UBBTW7T")).toBe(true);
    expect(LEAGUE_CODE.test("UBBTW0T")).toBe(false);
    expect(LEAGUE_CODE.test("abc")).toBe(false);
  });

  it("starts the week on Monday in South Africa", () => {
    expect(currentWeekStart(new Date("2026-12-13T21:48:00+02:00"))).toBe("2026-12-07");
    expect(currentWeekStart(new Date("2026-12-14T00:30:00+02:00"))).toBe("2026-12-14");
  });
});
