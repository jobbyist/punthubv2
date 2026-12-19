import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { flattenStrings } from "./translations";
import {
  clampGoals,
  groupByDay,
  isLocked,
  orderCompetitions,
  scoreLeagueShareText,
  scoreModeOpen,
  scoreModePoints,
  shiftWeek,
  SCORE_MODE_RELEASE_AT,
} from "./score-mode";

/**
 * Parity with `public.score_pick_points` in the database: every pick and final from 0-0 to 3-3, ordered by pick home,
 * pick away, final home, final away. Captured from the live function on 19 Dec 2026
 * (`select public.score_pick_points(ph, pa, fh, fa) ... order by ph, pa, fh, fa`).
 */
const DB_POINTS =
  "3000020000200002031100210002000001310012000100000113001100010000" +
  "0000300012001120200003000020000202110031000200000121001300010000" +
  "0000100031001210000020001300112020000200003000020211002100030000" +
  "0000100011003110000010002100131000002000120011302000020000200003";

describe("simple score points", () => {
  it.each([
    [{ home: 2, away: 1 }, { home: 2, away: 1 }, 3, "exact score"],
    [{ home: 3, away: 2 }, { home: 2, away: 1 }, 2, "right result and goal difference"],
    [{ home: 1, away: 0 }, { home: 2, away: 1 }, 2, "right result and goal difference"],
    [{ home: 3, away: 0 }, { home: 2, away: 1 }, 1, "right result only"],
    [{ home: 1, away: 1 }, { home: 2, away: 1 }, 0, "wrong result"],
    [{ home: 0, away: 2 }, { home: 2, away: 1 }, 0, "wrong result"],
    [{ home: 1, away: 1 }, { home: 0, away: 0 }, 2, "a different draw"],
    [{ home: 0, away: 0 }, { home: 0, away: 0 }, 3, "exact draw"],
    [{ home: 0, away: 3 }, { home: 1, away: 2 }, 1, "away win, wrong margin"],
  ])("%o against %o scores %i (%s)", (pick, final, points) => {
    expect(scoreModePoints(pick, final)).toBe(points);
  });

  it("matches the database rule for every score from 0-0 to 3-3", () => {
    expect(DB_POINTS).toHaveLength(256);
    let i = 0;
    for (let ph = 0; ph <= 3; ph++)
      for (let pa = 0; pa <= 3; pa++)
        for (let fh = 0; fh <= 3; fh++)
          for (let fa = 0; fa <= 3; fa++) {
            const expected = Number(DB_POINTS[i++]);
            expect(
              scoreModePoints({ home: ph, away: pa }, { home: fh, away: fa }),
              `${ph}-${pa} v ${fh}-${fa}`,
            ).toBe(expected);
          }
  });

  it("uses the same numbers as the migration", () => {
    const sql = readFileSync(
      join(
        import.meta.dirname,
        "..",
        "..",
        "supabase",
        "migrations",
        "20261219150000_mini_leagues_score_mode.sql",
      ),
      "utf8",
    );
    expect(sql).toContain("then 3");
    expect(sql).toContain("then 2");
    expect(sql).toContain("then 1");
    expect(sql).toContain("timestamptz '2027-01-08 07:00:00+02'");
    expect(Date.parse(SCORE_MODE_RELEASE_AT)).toBe(Date.parse("2027-01-08T07:00:00+02:00"));
  });
});

describe("simple score helpers", () => {
  it("keeps goals between 0 and 9", () => {
    expect(clampGoals(-1)).toBe(0);
    expect(clampGoals(12)).toBe(9);
    expect(clampGoals(Number.NaN)).toBe(0);
    expect(clampGoals(2.4)).toBe(2);
  });

  it("opens to members on 8 January 2027 and to admins before", () => {
    expect(scoreModeOpen(false, new Date("2027-01-08T04:59:59Z"))).toBe(false);
    expect(scoreModeOpen(false, new Date("2027-01-08T05:00:00Z"))).toBe(true);
    expect(scoreModeOpen(true, new Date("2026-12-19T10:00:00Z"))).toBe(true);
  });

  it("locks at kick-off and when the match is no longer scheduled", () => {
    const now = new Date("2027-01-09T15:00:00Z");
    expect(isLocked({ status: "scheduled", kickoff_at: "2027-01-09T15:30:00Z" }, now)).toBe(false);
    expect(isLocked({ status: "scheduled", kickoff_at: "2027-01-09T15:00:00Z" }, now)).toBe(true);
    expect(isLocked({ status: "postponed", kickoff_at: "2027-01-10T15:00:00Z" }, now)).toBe(true);
  });

  it("puts the Betway Premiership first", () => {
    expect(
      orderCompetitions(["Premier League", "Betway Premiership", "La Liga", "La Liga"]),
    ).toEqual(["Betway Premiership", "La Liga", "Premier League"]);
  });

  it("groups matches by South African day", () => {
    const days = groupByDay([
      { kickoff_at: "2027-01-09T22:30:00Z" },
      { kickoff_at: "2027-01-09T13:00:00Z" },
      { kickoff_at: "2027-01-10T14:00:00Z" },
    ]);
    expect(days.map(([d, rows]) => [d, rows.length])).toEqual([
      ["2027-01-09", 1],
      ["2027-01-10", 2],
    ]);
  });

  it("moves between weeks", () => {
    expect(shiftWeek("2027-01-04", 1)).toBe("2027-01-11");
    expect(shiftWeek("2027-01-04", -1)).toBe("2026-12-28");
  });

  it("shares only the league name and the link", () => {
    expect(scoreLeagueShareText("Office pool", "https://puntr.co.za/l/ABC2345")).toBe(
      'Guess the scores with me on Puntr in "Office pool". 3 points for the exact score. Free, 18+. https://puntr.co.za/l/ABC2345',
    );
  });
});

const load = (code: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", code, "leagues.json"), "utf8"),
    ),
  );

describe("simple score copy", () => {
  it.each(["en-ZA", "af"])("has %s copy for every score-mode key", (code) => {
    const copy = load(code);
    for (const k of [
      "mode.legend",
      "mode.markets",
      "mode.marketsBody",
      "mode.score",
      "mode.scoreBody",
      "mode.competitions",
      "mode.competitionsHint",
      "mode.badge",
      "scores.tab",
      "scores.leagueOnly",
      "scores.locks",
      "scores.locked",
      "scores.saved",
      "scores.clear",
      "scores.empty",
      "scores.prev",
      "scores.next",
      "scores.others",
      "scores.noOthers",
      "scores.final",
      "scores.points_other",
      "scores.notCounted",
      "scores.home",
      "scores.away",
      "scores.increase",
      "scores.decrease",
      "scores.rules",
      "scores.matchBox",
      "scores.matchBoxBody",
      "scores.matchBoxCta",
      "scores.due_other",
      "table.exactResult",
      "settings.title",
      "settings.body",
      "settings.toScore",
      "settings.toMarkets",
      "settings.locked",
      "settings.done",
    ])
      expect(copy[k], k).toBeTruthy();
  });
});
