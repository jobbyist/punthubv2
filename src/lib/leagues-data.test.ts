import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  currentWeekStart,
  LEAGUE_BONUS_MIN_MEMBERS,
  LEAGUE_CODE,
  LEAGUE_ERROR_KEYS,
  leagueErrorKey,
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
    for (const k of ["ongoing", "festive", "ongoingLong", "festiveLong"])
      expect(copy[`season.${k}`], k).toBeTruthy();
  });

  it.each(["en-ZA", "af"])("has %s copy for the league bonus nudge", (code) => {
    const copy = load(code);
    expect(copy["page.bonusOn"]).toBeTruthy();
    expect(copy["page.bonusInvite"]).toContain("{{count}}");
  });

  it("unlocks bonuses at 4 members", () => {
    expect(LEAGUE_BONUS_MIN_MEMBERS).toBe(4);
  });

  it("maps database errors to copy keys", () => {
    expect(leagueErrorKey("This league is full")).toBe("full");
    expect(leagueErrorKey("You can be in up to 3 leagues")).toBe("limit");
    expect(leagueErrorKey("AI profiles cannot join private leagues")).toBe("ai");
    expect(leagueErrorKey("Your account is on a break")).toBe("break");
    expect(LEAGUE_ERROR_KEYS).toContain(leagueErrorKey("something unexpected"));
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
