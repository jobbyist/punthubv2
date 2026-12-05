/** Every literal translation key in the app must exist in English, so no member ever sees a raw key. */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

import { flattenStrings } from "./translations";

const SRC = join(import.meta.dirname, "..");
const LOCALE = join(SRC, "locales", "en-ZA");

const keys = new Map<string, string[]>(
  readdirSync(LOCALE)
    .filter((f) => f.endsWith(".json"))
    .map((f) => [
      f.replace(/\.json$/, ""),
      Object.keys(flattenStrings(JSON.parse(readFileSync(join(LOCALE, f), "utf8")))),
    ]),
);

function exists(ns: string, key: string): boolean {
  return (keys.get(ns) ?? []).some(
    (k) => k === key || k.startsWith(`${key}.`) || k.startsWith(`${key}_`),
  );
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [path] : [];
  });
}

/** Keys used through `useTranslation("ns")` aliases. A key passes if any namespace bound in the file has it. */
function missingIn(file: string): string[] {
  const code = readFileSync(file, "utf8");
  const aliases = new Map<string, Set<string>>();
  for (const m of code.matchAll(
    /const\s*(?:\{\s*t(?:\s*:\s*(\w+))?[^}]*\}\s*=\s*useTranslation\(\s*"([\w-]+)"|(\w+)\s*=\s*headT\([^")]*"([\w-]+)")/g,
  )) {
    const alias = m[3] ?? m[1] ?? "t";
    aliases.set(alias, (aliases.get(alias) ?? new Set()).add((m[4] ?? m[2])!));
  }
  const all = [...new Set([...aliases.values()].flatMap((s) => [...s]))];
  const out: string[] = [];
  for (const [alias, namespaces] of aliases) {
    const call = new RegExp(`(?<![\\w.])${alias}\\(\\s*"([\\w.:-]+)"([^)]{0,160})`, "g");
    for (const m of code.matchAll(call)) {
      const raw = m[1]!;
      if (raw.endsWith(".")) continue; // built by concatenation
      const explicit = /\bns:\s*"([\w-]+)"/.exec(m[2] ?? "")?.[1];
      const [ns, key] = raw.includes(":") ? raw.split(":") : [explicit, raw];
      const search = ns ? [ns] : [...namespaces, ...all];
      if (!search.some((n) => exists(n, key!))) out.push(`${relative(SRC, file)}: ${raw}`);
    }
  }
  return out;
}

describe("translation keys", () => {
  it("every literal key used by a component exists in en-ZA", () => {
    expect(sources(SRC).flatMap(missingIn)).toEqual([]);
  });
});
