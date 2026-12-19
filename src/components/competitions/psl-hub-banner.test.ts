import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { PSL_HUB_PLACEMENTS } from "./psl-hub-banner";

const load = (lang: string) =>
  JSON.parse(
    readFileSync(join(import.meta.dirname, "../../locales", lang, "competitions.json"), "utf8"),
  ) as { banner: Record<string, string> };

describe("PSL hub banner copy", () => {
  it.each(["en-ZA", "af"])("%s has a line for every placement", (lang) => {
    const banner = load(lang).banner;
    for (const p of PSL_HUB_PLACEMENTS) expect(banner[p], p).toBeTruthy();
  });
});
