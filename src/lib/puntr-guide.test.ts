import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { GUIDE_GROUPS, GUIDE_TOOLKIT, GUIDE_VIDEO_POSTER, GUIDE_VIDEO_URL } from "./puntr-guide";
import { flattenStrings } from "./translations";

const root = join(import.meta.dirname, "..", "..");
const load = (code: string) =>
  flattenStrings(
    JSON.parse(readFileSync(join(root, "src", "locales", code, "howitworks.json"), "utf8")),
  );

describe("Puntr guide toolkit", () => {
  it.each(["en-ZA", "af"])("has %s copy for every toolkit entry", (code) => {
    const copy = load(code);
    for (const { key } of GUIDE_TOOLKIT) {
      expect(copy[`toolkit.items.${key}.title`], `${code} ${key}.title`).toBeTruthy();
      expect(copy[`toolkit.items.${key}.body`], `${code} ${key}.body`).toBeTruthy();
    }
    for (const group of GUIDE_GROUPS)
      expect(copy[`toolkit.group.${group}`], `${code} ${group}`).toBeTruthy();
  });

  it("ships the explainer video and poster with the site", () => {
    expect(existsSync(join(root, "public", GUIDE_VIDEO_URL))).toBe(true);
    expect(existsSync(join(root, "public", GUIDE_VIDEO_POSTER))).toBe(true);
  });

  it("links only to site pages", () => {
    for (const { to } of GUIDE_TOOLKIT) expect(to).toMatch(/^(\/[a-z-]+)+$/);
  });
});
