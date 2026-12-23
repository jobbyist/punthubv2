import { describe, expect, it } from "vitest";

import {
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
    const to = MENU_GROUPS.flatMap((g) => g.items.map((i) => i.to));
    expect(new Set(to).size).toBe(to.length);
  });
});
