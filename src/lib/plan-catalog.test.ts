import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { PLAN_FEATURES, paygEntries, planEntries } from "./plan-catalog";
import { flattenStrings, tokensOf } from "./translations";

const load = (code: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", code, "plans.json"), "utf8"),
    ),
  );
const before = Date.parse("2026-12-06T12:00:00+02:00");
const after = Date.parse("2026-12-08T12:00:00+02:00");

describe("plan catalog", () => {
  it.each(["en-ZA", "af"])("has complete %s copy, with every value supplied", (code) => {
    const copy = load(code);
    for (const entry of planEntries(after)) {
      for (const field of ["name", "payg", "pro"]) {
        const key = `catalog.${entry.key}.${field}`;
        expect(copy[key], key).toBeTruthy();
        for (const token of tokensOf(copy[key]!))
          expect(Object.keys(entry.values), key).toContain(token.replace(/[{}]/g, ""));
      }
    }
  });

  it("leaves the Betslip Builder out until its release", () => {
    expect(planEntries(before).map((e) => e.key)).not.toContain("builder");
    expect(planEntries(after)).toHaveLength(PLAN_FEATURES.length);
    expect(paygEntries(after).every((e) => e.credits !== null)).toBe(true);
  });
});
