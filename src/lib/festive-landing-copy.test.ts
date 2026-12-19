import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { FESTIVE_STEPS } from "./festive-campaign";
import { flattenStrings } from "./translations";

const load = (code: string, ns: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", code, `${ns}.json`), "utf8"),
    ),
  );

describe("Festive League landing and league sign-up step copy", () => {
  it.each(["en-ZA", "af"])("has every %s key, including the templated steps", (code) => {
    const leagues = load(code, "leagues");
    const keys = [
      "kicker",
      "dates",
      "members",
      "promise",
      "join",
      "signup",
      "metaTitle",
      "metaDescription",
      ...FESTIVE_STEPS,
    ];
    for (const k of keys) expect(leagues[`invite.festive.${k}`], k).toBeTruthy();

    const auth = load(code, "auth");
    for (const k of ["kicker", "joining", "title", "body", "later", "cta"])
      expect(auth[`join.league.${k}`], k).toBeTruthy();
    expect(auth["join.inAppNote"]).toBeTruthy();
  });

  it("never promises money in the landing copy", () => {
    const leagues = load("en-ZA", "leagues");
    const text = Object.entries(leagues)
      .filter(([k]) => k.startsWith("invite.festive."))
      .map(([, v]) => v)
      .join(" ")
      .toLowerCase();
    for (const banned of ["win money", "earn", "guaranteed", "value bet"])
      expect(text).not.toContain(banned);
  });
});
