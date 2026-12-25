import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  COMING_UPDATES,
  LATER_UPDATES,
  LIVE_UPDATES,
  comingUpdates,
  liveUpdates,
  onNow,
} from "./puntr-updates";
import { flattenStrings } from "./translations";

const root = join(import.meta.dirname, "..");
const load = (code: string, ns: string) =>
  flattenStrings(JSON.parse(readFileSync(join(root, "locales", code, `${ns}.json`), "utf8")));
const at = (iso: string) => Date.parse(iso);

describe("Puntr updates", () => {
  it.each(["en-ZA", "af"])("has %s copy for every item", (code) => {
    const copy = load(code, "updates");
    for (const [group, list] of [
      ["live", LIVE_UPDATES],
      ["coming", COMING_UPDATES],
      ["later", LATER_UPDATES],
    ] as const)
      for (const { key } of list)
        for (const f of ["title", "body"])
          expect(copy[`${group}.${key}.${f}`], `${code} ${group}.${key}.${f}`).toBeTruthy();
    for (const u of COMING_UPDATES.filter((c) => c.when === "own"))
      expect(copy[`coming.${u.key}.when`], `${code} coming.${u.key}.when`).toBeTruthy();
  });

  it("links only to pages on the site", () => {
    for (const { to } of [...LIVE_UPDATES, ...COMING_UPDATES, ...LATER_UPDATES]) {
      if (to === null) continue;
      const name = to.slice(1);
      const page = name.startsWith("sports/")
        ? "sports.$sport"
        : name.startsWith("competitions/")
          ? "competitions.$slug"
          : name.startsWith("l/")
            ? "l.$code"
            : name;
      expect(
        [`${page}.tsx`, `${page}.index.tsx`].some((f) => existsSync(join(root, "routes", f))),
        to,
      ).toBe(true);
    }
  });

  it("drops each dated item once it is over", () => {
    const keys = (iso: string) => comingUpdates(at(iso)).map((u) => u.key);
    expect(keys("2026-12-25T23:00:00+02:00")).toEqual([
      "festiveLeague",
      "doubleBonus",
      "npiVol3",
      "annualPass",
      "giveaway",
      "simpleScore",
      "npiFridays",
      "goodSport",
    ]);
    expect(keys("2026-12-31T13:00:00+02:00")).not.toContain("npiVol3");
    expect(keys("2027-01-01T00:00:00+02:00")).not.toContain("annualPass");
    expect(keys("2027-01-08T07:00:00+02:00")).toEqual(["giveaway", "npiFridays", "goodSport"]);
    expect(keys("2027-04-01T00:00:00+02:00")).toEqual([]);
  });

  it("moves Simple score from coming to live at its release time", () => {
    const live = (iso: string) => liveUpdates(at(iso)).map((u) => u.key);
    expect(live("2027-01-08T06:59:00+02:00")).not.toContain("simpleScore");
    expect(live("2027-01-08T07:00:00+02:00")[0]).toBe("simpleScore");
  });

  it("shows the Festive League as on now only while it runs", () => {
    const festive = COMING_UPDATES[0];
    expect(onNow(festive, at("2026-12-25T23:59:00+02:00"))).toBe(false);
    expect(onNow(festive, at("2026-12-26T00:00:00+02:00"))).toBe(true);
    expect(onNow(festive, at("2027-01-08T00:00:00+02:00"))).toBe(false);
  });

  it("lists Fantasy Arena as live and football only", () => {
    expect(LIVE_UPDATES.map((u) => u.key as string)).toContain("fantasyArena");
    expect(LATER_UPDATES.map((u) => u.key as string)).not.toContain("fantasyArena");
    for (const code of ["en-ZA", "af"]) {
      const copy = load(code, "updates");
      const text = `${copy["live.fantasyArena.title"]} ${copy["live.fantasyArena.body"]}`;
      expect(text).toMatch(/football|sokker/i);
      expect(text).not.toMatch(/rugby|basket|early access|tester/i);
    }
  });
});
