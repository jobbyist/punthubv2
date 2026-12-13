/**
 * Founding Member sign-ups are closed (owner decision, 13 Dec 2026). No string a visitor can see may invite them to
 * become a Founding Member, claim a spot or join early access, and the paid pass is just "Annual Pass". Existing
 * Founding Members keep their badges and numbers, so labels such as "Founding Member #{{number}}" stay.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { SEARCH_PAGES } from "@/components/search/site-search";

import { flattenStrings } from "./translations";

const LOCALES = join(import.meta.dirname, "..", "locales");

function strings(locale: string): [string, string][] {
  return readdirSync(join(LOCALES, locale))
    .filter((f) => f.endsWith(".json"))
    .flatMap((f) =>
      Object.entries(
        flattenStrings(JSON.parse(readFileSync(join(LOCALES, locale, f), "utf8"))),
      ).map(([k, v]) => [`${f.replace(/\.json$/, "")}:${k}`, String(v)] as [string, string]),
    );
}

const PROSPECT_EN =
  /become a founding|claim (your|a) founding|founding (spot|place|access|offer)s?\b|founding member sign-ups|founding sign-ups|first 100|early access list|founding (member )?annual pass/i;
const PROSPECT_AF =
  /stigtersplek|stigtersaanbod|registrasie (vir|as) stigterslid|eerste 100|vroeë-toegangslys|stigters-jaarpas|stigterslid-jaarpas/i;

describe("founding sign-ups are closed", () => {
  it("no en-ZA string invites visitors to become a Founding Member", () => {
    expect(
      strings("en-ZA").filter(([k, v]) => PROSPECT_EN.test(v) && !k.startsWith("admin:")),
    ).toEqual([]);
  });

  it("no af string invites visitors to become a Founding Member", () => {
    expect(
      strings("af").filter(([k, v]) => PROSPECT_AF.test(v) && !k.startsWith("admin:")),
    ).toEqual([]);
  });

  it("every site-search page has a title and subtitle in en-ZA and af", () => {
    for (const locale of ["en-ZA", "af"]) {
      const nav = flattenStrings(
        JSON.parse(readFileSync(join(LOCALES, locale, "nav.json"), "utf8")),
      );
      for (const p of SEARCH_PAGES) {
        expect(nav[`search.pages.${p.key}.title`], `${locale} ${p.key}`).toBeTruthy();
        expect(nav[`search.pages.${p.key}.sub`], `${locale} ${p.key}`).toBeTruthy();
      }
      expect(SEARCH_PAGES.some((p) => p.to === "/founding")).toBe(false);
    }
  });
});
