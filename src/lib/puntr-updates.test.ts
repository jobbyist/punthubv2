import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  COMING_UPDATES,
  LATER_UPDATES,
  LIVE_UPDATES,
  comingUpdates,
  laterUpdates,
  liveUpdates,
  onNow,
} from "./puntr-updates";
import { guideShows } from "./puntr-guide";
import { ARENA_SPORTS, type ArenaSport } from "./fantasy-rules";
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
    const keys = (iso: string) => comingUpdates(at(iso), []).map((u) => u.key);
    expect(keys("2026-12-25T23:00:00+02:00")).toEqual([
      "festiveLeague",
      "doubleBonus",
      "fantasyArena",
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
    const live = (iso: string) => liveUpdates(at(iso), []).map((u) => u.key);
    expect(live("2027-01-08T06:59:00+02:00")).not.toContain("simpleScore");
    expect(live("2027-01-08T07:00:00+02:00")[0]).toBe("simpleScore");
  });

  it("shows the Festive League as on now only while it runs", () => {
    const festive = COMING_UPDATES[0];
    expect(onNow(festive, at("2026-12-25T23:59:00+02:00"))).toBe(false);
    expect(onNow(festive, at("2026-12-26T00:00:00+02:00"))).toBe(true);
    expect(onNow(festive, at("2027-01-08T00:00:00+02:00"))).toBe(false);
  });

  it("puts Fantasy Arena in exactly one list, by the Arena's own switches", () => {
    const where = (iso: string, open: readonly ArenaSport[]) => {
      const now = at(iso);
      return [
        liveUpdates(now, open).some((u) => u.key === "fantasyArena") && "live",
        comingUpdates(now, open).some((u) => u.key === "fantasyArena") && "coming",
        laterUpdates(now, open).some((u) => u.key === "fantasyArena") && "later",
      ].filter(Boolean);
    };
    // Closed: dated until the opening day is over, then undated.
    expect(where("2026-12-26T09:00:00+02:00", [])).toEqual(["coming"]);
    expect(where("2026-12-28T12:05:00+02:00", [])).toEqual(["coming"]);
    expect(where("2026-12-29T00:00:00+02:00", [])).toEqual(["later"]);
    // Open: live at once, even if the owner opens it before the planned time.
    expect(where("2026-12-28T11:00:00+02:00", ["soccer"])).toEqual(["live"]);
    expect(where("2027-02-01T09:00:00+02:00", ["soccer", "rugby"])).toEqual(["live"]);
    expect(liveUpdates(at("2026-12-28T12:00:00+02:00"), ["soccer"])[0]?.key).toBe("fantasyArena");
  });

  it("lists Story Mode, Face-Off and rare cards as live only when they are open, and as later only if the Arena opened without them", () => {
    const extrasIn = (list: readonly { key: string }[]) =>
      list.map((u) => u.key).filter((k) => /^arena/.test(k));
    const noon = at("2026-12-28T12:00:00+02:00");
    const before = at("2026-12-26T09:00:00+02:00");
    expect(extrasIn(liveUpdates(before, [], ["story", "faceoff", "cards"]))).toEqual([]);
    expect(extrasIn(laterUpdates(before, [], []))).toEqual([]);
    expect(extrasIn(liveUpdates(noon, ["soccer"], ["story"]))).toEqual(["arenaStory"]);
    expect(extrasIn(laterUpdates(noon, ["soccer"], ["story"]))).toEqual([
      "arenaFaceoff",
      "arenaCards",
    ]);
    expect(guideShows("arenaStory", ["soccer"], ["story"])).toBe(true);
    expect(guideShows("arenaCards", ["soccer"], ["story"])).toBe(false);
    expect(guideShows("duels", [], [])).toBe(true);
  });

  it("lists each market feature only while its own switch is on", () => {
    const now = at("2026-12-30T09:00:00+02:00");
    const keys = (market: Parameters<typeof liveUpdates>[3]) =>
      liveUpdates(now, [], [], market).map((u) => u.key as string);
    const items = ["marketMoves", "beatTheMarket", "puntrVMarket"];
    expect(keys([]).filter((k) => items.includes(k))).toEqual([]);
    expect(keys(["market_moves", "beat_market", "market_week"]).slice(0, 3)).toEqual(items);
    expect(keys(["market_week"])[0]).toBe("puntrVMarket");
    expect(guideShows("marketMoves", [], [])).toBe(false);
    expect(guideShows("marketMoves", [], [], ["market_moves"])).toBe(true);
  });

  it("names only the Arena sports that are open", () => {
    for (const code of ["en-ZA", "af"]) {
      const copy = load(code, "updates");
      const how = load(code, "howitworks")["toolkit.items.fantasyArena.body"];
      for (const text of [copy["live.fantasyArena.body"], how]) {
        expect(text).toContain("{{sports}}");
        expect(text).not.toMatch(/football|sokker|rugby|basket/i);
      }
      for (const sport of ARENA_SPORTS) expect(copy[`arena.${sport}`]).toBeTruthy();
    }
  });
});
