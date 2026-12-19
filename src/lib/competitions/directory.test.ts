import { describe, expect, it } from "vitest";

import {
  competitionBySlug,
  competitionPath,
  competitionSlug,
  directoryCompetitions,
  FEATURED_COMPETITION,
  PSL_HUB_PATH,
} from "./directory";

describe("league directory", () => {
  it("puts the Betway Premiership first", () => {
    expect(directoryCompetitions()[0]?.key).toBe(FEATURED_COMPETITION);
    expect(PSL_HUB_PATH).toBe("/competitions/betway-premiership");
  });

  it("gives every covered competition a unique slug that resolves back to it", () => {
    const list = directoryCompetitions();
    const slugs = list.map((c) => competitionSlug(c.name));
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const c of list) {
      expect(competitionSlug(c.name)).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(competitionBySlug(competitionSlug(c.name))?.key).toBe(c.key);
      expect(competitionPath(c)).toBe(`/competitions/${competitionSlug(c.name)}`);
    }
  });

  it("drops accents and accepts the short key", () => {
    expect(competitionSlug("Süper Lig")).toBe("super-lig");
    expect(competitionBySlug("psl")?.key).toBe("psl");
    expect(competitionBySlug("not-a-league")).toBeNull();
  });
});
