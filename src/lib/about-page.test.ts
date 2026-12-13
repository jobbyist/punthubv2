import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { ABOUT_LAYER_KEYS, comingNext } from "./about-page";
import { SPORT_ROADMAP } from "./roadmap";
import { flattenStrings } from "./translations";

const load = (code: string, file: string) =>
  flattenStrings(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "locales", code, `${file}.json`), "utf8")),
  );

describe("About page", () => {
  it("lists the roadmap sports in roadmap order, with no football and no athletics", () => {
    const next = comingNext("2026-12-01");
    expect(next.flatMap((n) => n.sports)).toEqual(
      SPORT_ROADMAP.map((s) => s.sport).filter((s) => s !== "soccer"),
    );
    expect(next.flatMap((n) => n.sports)).not.toContain("athletics" as never);
    expect(next[0]).toMatchObject({ sports: ["basketball", "rugby"], weeks: [2, 2] });
    expect(next[0]!.from).toBe("2026-12-08");
  });

  it.each(["en-ZA", "af"])("has %s copy for every layer and roadmap sport", (code) => {
    const about = load(code, "about");
    for (const key of ABOUT_LAYER_KEYS) {
      expect(about[`ecosystem.${key}.title`], key).toBeTruthy();
      expect(about[`ecosystem.${key}.body`], key).toBeTruthy();
    }
    const roadmap = load(code, "roadmap");
    for (const { sport } of SPORT_ROADMAP) expect(roadmap[`sport.${sport}.name`], sport).toBeTruthy();
  });

  it("keeps the page and share titles the same, and the partner heading short", () => {
    for (const code of ["en-ZA", "af"]) {
      const about = load(code, "about");
      expect(about["meta.title"]).toBe(about["meta.ogTitle"]);
      expect(about["tech.title3"]).not.toMatch(/…|\.\.\./);
    }
  });

  it("has no Founding Member invitation copy", () => {
    for (const code of ["en-ZA", "af"]) {
      const about = load(code, "about");
      expect(Object.values(about).join(" ")).not.toMatch(/founding member|stigterslid/i);
    }
  });
});
