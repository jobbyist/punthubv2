import { describe, expect, it } from "vitest";

import { CHANGELOG_ITEMS, missingChangelogItems } from "./changelog-sync";

describe("legal changelog items", () => {
  it("has unique, non-empty titles and details", () => {
    const titles = CHANGELOG_ITEMS.map((i) => i.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const i of CHANGELOG_ITEMS) {
      expect(i.title.length).toBeGreaterThan(5);
      expect(i.detail.length).toBeGreaterThan(10);
    }
  });
  it("only adds what the tracker lacks and never repeats a row", () => {
    const first = CHANGELOG_ITEMS[0]!.title;
    const missing = missingChangelogItems([first]);
    expect(missing.length).toBe(CHANGELOG_ITEMS.length - 1);
    expect(missing.some((i) => i.title === first)).toBe(false);
    expect(missingChangelogItems(CHANGELOG_ITEMS.map((i) => i.title))).toEqual([]);
  });
});
