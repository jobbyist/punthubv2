import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  ALLOWED_PROPERTY_KEYS,
  EVENT_NAME_PATTERN,
  NEW_CATEGORY_RULES,
  NEW_EVENT_NAMES,
  releaseSlug,
  routeSurface,
  TRACKED_EVENTS,
} from "./analytics-events";

const SRC = join(import.meta.dirname, "..");
const MIGRATION = readFileSync(
  join(SRC, "..", "supabase", "migrations", "20261213210000_analytics_flow_events.sql"),
  "utf8",
);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && name !== "analytics-events.ts"
      ? [full]
      : [];
  });
}
const code = sourceFiles(SRC)
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

describe("Job 8 analytics events", () => {
  it("names match the database pattern and are unique", () => {
    const names = TRACKED_EVENTS.map((e) => e.name);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n, n).toMatch(EVENT_NAME_PATTERN);
  });

  it("uses only allow-listed property keys and never fixture_id", () => {
    for (const e of TRACKED_EVENTS) {
      for (const k of e.props) {
        expect(ALLOWED_PROPERTY_KEYS as readonly string[], `${e.name}.${k}`).toContain(k);
        expect(k).not.toBe("fixture_id");
      }
    }
  });

  it("fires every declared event through trackEvent somewhere in src", () => {
    for (const e of TRACKED_EVENTS) {
      expect(code, e.name).toMatch(new RegExp(`trackEvent\\(\\s*"${e.name}"`));
    }
  });

  it("sends only declared property keys when the call passes an object literal", () => {
    for (const name of TRACKED_EVENTS.map((e) => e.name)) {
      const def = TRACKED_EVENTS.find((e) => e.name === name)!;
      const calls = code.matchAll(
        new RegExp(`trackEvent\\(\\s*"${name}"\\s*,\\s*\\{([^}]*)\\}`, "g"),
      );
      for (const [, body] of calls) {
        const keys = (body ?? "")
          .split(",")
          .map((part) => part.split(":")[0]?.trim() ?? "")
          .filter(Boolean);
        for (const k of keys) expect(def.props as readonly string[], `${name}.${k}`).toContain(k);
      }
    }
  });

  it("no declared event passes fixture_id in an inline payload", () => {
    for (const { name } of TRACKED_EVENTS) {
      const calls = code.matchAll(
        new RegExp(`trackEvent\\(\\s*"${name}"\\s*,\\s*\\{([^}]*)\\}`, "g"),
      );
      for (const [, body] of calls) expect(body, name).not.toContain("fixture_id");
    }
  });

  it("the migration assigns each category rule and the declared category", () => {
    for (const rule of NEW_CATEGORY_RULES) {
      expect(MIGRATION).toContain(`~ '${rule.pattern}' THEN '${rule.category}'`);
    }
    for (const e of TRACKED_EVENTS) {
      const rule = NEW_CATEGORY_RULES.find((r) => new RegExp(r.pattern).test(e.name));
      expect(rule?.category, e.name).toBe(e.category);
    }
  });

  it("keeps the property allow-list in the migration identical to the list here", () => {
    for (const k of ALLOWED_PROPERTY_KEYS) expect(MIGRATION, k).toContain(`'${k}'`);
  });

  it("derives safe surface and slug values", () => {
    expect(routeSurface("/")).toBe("home");
    expect(routeSurface("/pricing?x=1")).toBe("pricing");
    expect(routeSurface("/match/abc-123")).toBe("match");
    expect(releaseSlug("/newsroom/puntpicks-launch")).toBe("puntpicks-launch");
    expect(releaseSlug("https://example.com")).toBe("none");
    expect(releaseSlug(null)).toBe("none");
  });
});
