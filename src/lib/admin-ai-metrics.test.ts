import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { AI_ACTIVITY_SETTINGS, AI_METRICS } from "./admin-ai-metrics";
import { flattenStrings } from "./translations";

const admin = flattenStrings(
  JSON.parse(
    readFileSync(join(import.meta.dirname, "..", "locales", "en-ZA", "admin.json"), "utf8"),
  ),
);

describe("admin AI participant copy", () => {
  it.each([...AI_METRICS])("has a label for metric %s", (k) => {
    expect(admin[`analytics.ai.t.${k}`]).toBeTruthy();
  });
  it.each([...AI_ACTIVITY_SETTINGS])("has a label for setting %s", (k) => {
    expect(admin[`system.s.${k}`]).toBeTruthy();
  });
});
