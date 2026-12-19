import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { flattenStrings } from "../translations";
import {
  longestRun,
  PSL_AWARD_KEYS,
  PSL_AWARDS_2025_26,
  PSL_CHAMPIONS,
  PSL_TOP_SCORERS,
  titlesByClub,
} from "./psl-history";

const load = (code: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, "..", "..", "locales", code, "competitions.json"),
        "utf8",
      ),
    ),
  );

describe("PSL history", () => {
  it.each(["en-ZA", "af"])("has %s copy for every award key", (code) => {
    const copy = load(code);
    for (const key of PSL_AWARD_KEYS) expect(copy[`pslStats.awards.${key}`], key).toBeTruthy();
  });

  it("only uses known award keys, once each", () => {
    const keys = PSL_AWARDS_2025_26.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(PSL_AWARD_KEYS).toContain(k);
  });

  it("lists one champion per season, oldest first, with no gaps", () => {
    expect(PSL_CHAMPIONS[0]!.season).toBe("1996/97");
    PSL_CHAMPIONS.forEach((c, i) => {
      const start = 1996 + i;
      expect(c.season).toBe(`${start}/${String((start + 1) % 100).padStart(2, "0")}`);
    });
  });

  it("counts titles per club, most first", () => {
    const clubs = titlesByClub();
    expect(clubs[0]).toEqual({ club: "Mamelodi Sundowns", titles: 15, last: "2024/25" });
    expect(clubs.reduce((n, c) => n + c.titles, 0)).toBe(PSL_CHAMPIONS.length);
  });

  it("finds the longest run of titles", () => {
    expect(longestRun()).toEqual({
      club: "Mamelodi Sundowns",
      seasons: 8,
      from: "2017/18",
      to: "2024/25",
    });
  });

  it("keeps the top scorers in goal order", () => {
    const goals = PSL_TOP_SCORERS.rows.map((r) => r.goals);
    expect([...goals].sort((a, b) => b - a)).toEqual(goals);
  });
});
