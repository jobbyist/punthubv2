import { describe, expect, it } from "vitest";

import { RIVALS, SUPERBRU_COMPARISON, WATCH_NOTES } from "./rivals";

describe("competitor research", () => {
  it("ranks rivals 1..n with no gaps", () => {
    expect(RIVALS.map((r) => r.rank)).toEqual(RIVALS.map((_, i) => i + 1));
  });

  it("dates every rival and links only https sources", () => {
    for (const r of RIVALS) {
      expect(r.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.sources.length).toBeGreaterThan(0);
      for (const s of r.sources) expect(s.url).toMatch(/^https:\/\//);
    }
    for (const n of WATCH_NOTES) expect(n.source.url).toMatch(/^https:\/\//);
  });

  it("keeps Superbru rows unique and complete", () => {
    const areas = SUPERBRU_COMPARISON.map((r) => r.area);
    expect(new Set(areas).size).toBe(areas.length);
    for (const r of SUPERBRU_COMPARISON) {
      expect(r.puntr.trim()).not.toBe("");
      expect(r.superbru.trim()).not.toBe("");
    }
  });
});
