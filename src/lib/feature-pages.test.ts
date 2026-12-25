import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  PUNTPICKS_FACT_KEYS,
  PUNTPICKS_HOW_KEYS,
  PUNTPOINTS_EARN_KEYS,
  PUNTPOINTS_FACT_KEYS,
  PUNTPOINTS_RULE_KEYS,
  PUNTPOINTS_SPEND_KEYS,
  PUNTPOINTS_WEEK_KEYS,
} from "./feature-pages";
import { STREAK_TARGETS } from "./puntpoints-week";
import { flattenStrings } from "./translations";

const load = (code: string, ns: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", code, `${ns}.json`), "utf8"),
    ),
  );

describe("feature page copy", () => {
  it.each(["en-ZA", "af"])("has every PuntPoints key in %s", (code) => {
    const copy = load(code, "pages");
    const keys = [
      ...PUNTPOINTS_EARN_KEYS.flatMap((k) =>
        ["value", "title", "body"].map((f) => `puntpoints.earn.items.${k}.${f}`),
      ),
      ...PUNTPOINTS_SPEND_KEYS.flatMap((k) =>
        ["title", "body"].map((f) => `puntpoints.spend.items.${k}.${f}`),
      ),
      ...PUNTPOINTS_RULE_KEYS.flatMap((k) =>
        ["title", "body"].map((f) => `puntpoints.rules.${k}.${f}`),
      ),
      ...PUNTPOINTS_FACT_KEYS.flatMap((k) => [
        `puntpoints.facts.${k}`,
        `puntpoints.facts.${k}Value`,
      ]),
      ...PUNTPOINTS_WEEK_KEYS.map((k) => `puntpoints.week.${k}`),
      ...STREAK_TARGETS.map((n) => `puntpoints.week.next${n}`),
    ];
    for (const key of keys) expect(copy[key], key).toBeTruthy();
  });

  it.each(["en-ZA", "af"])("has every PuntPicks key in %s", (code) => {
    const copy = load(code, "puntpicks");
    const keys = [
      ...PUNTPICKS_FACT_KEYS.map((k) => `hero.facts.${k}`),
      ...PUNTPICKS_HOW_KEYS.flatMap((k) => [`how.${k}`, `how.${k}Title`]),
    ];
    for (const key of keys) expect(copy[key], key).toBeTruthy();
  });
});
