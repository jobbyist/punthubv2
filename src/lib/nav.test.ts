import { describe, expect, it } from "vitest";

import {
  ARENA_NAV,
  DOCK_SHEETS,
  FOOTER_GROUPS,
  HEADER_LINKS,
  MENU_GROUPS,
  MENU_TILES,
  ROADMAP_SPORT_KEYS,
} from "./nav";
import af from "@/locales/af/nav.json";
import en from "@/locales/en-ZA/nav.json";

const get = (o: unknown, path: string) =>
  path.split(".").reduce<unknown>((v, k) => (v as Record<string, unknown> | undefined)?.[k], o);

const keys = [
  ...MENU_TILES.map((t) => `menu.tile.${t.key}`),
  ...HEADER_LINKS.map((t) => `menu.item.${t.key}`),
  ...[...MENU_GROUPS, ...FOOTER_GROUPS].flatMap((g) => [
    `menu.group.${g.key}`,
    ...g.items.map((i) => `menu.item.${i.key}`),
  ]),
  ...Object.entries(DOCK_SHEETS).flatMap(([k, s]) => [
    `mobile.dock.${k}`,
    ...s.items.map((i) => `menu.item.${i.key}`),
  ]),
  ...["home", "dock.pick", "dock.me", "dock.join"].map((k) => `mobile.${k}`),
  ...ROADMAP_SPORT_KEYS.map((s) => `sport.${s}`),
];

describe("site navigation", () => {
  it.each([
    ["en-ZA", en],
    ["af", af],
  ] as const)("has copy for every destination in %s", (_l, copy) => {
    expect(keys.filter((k) => typeof get(copy, k) !== "string")).toEqual([]);
  });
  it("lists each page once in the menu", () => {
    const to: string[] = [
      ...MENU_TILES.map((i) => i.to),
      ...MENU_GROUPS.flatMap((g) => g.items.map((i) => i.to)),
    ];
    expect(new Set(to).size).toBe(to.length);
  });
  it("shows Fantasy Arena beside Leaderboards in the desktop row at every desktop width", () => {
    const at = HEADER_LINKS.findIndex((l) => l.key === "fantasyArena");
    expect(HEADER_LINKS[at + 1]?.key).toBe("leaderboards");
    expect(HEADER_LINKS.slice(at, at + 2).some((l) => "roomy" in l)).toBe(false);
  });
  // Owner, 26 Dec 2026: Fantasy Arena takes the Leaderboards tile's place, and Leaderboards stays in the menu.
  it("gives Fantasy Arena the third tile and keeps Leaderboards below it", () => {
    const tiles: string[] = MENU_TILES.map((i) => i.key);
    expect(tiles[2]).toBe("fantasyArena");
    expect(tiles.indexOf("leaderboards")).toBeGreaterThan(2);
    expect(MENU_TILES[2].to).toBe(ARENA_NAV.visitor);
  });
  // Owner, 26 Dec 2026: no tab of its own in the bottom bar, so there are two either side of Pick.
  it("opens Fantasy Arena from the Community tab, and lights that tab up there", () => {
    expect(DOCK_SHEETS.community.items[0].key).toBe("fantasyArena");
    expect(DOCK_SHEETS.community.match).toContain(ARENA_NAV.visitor);
  });
});
