import { describe, expect, it } from "vitest";

import af from "@/locales/af/account.json";
import enZA from "@/locales/en-ZA/account.json";
import { PROFILE_SECTIONS } from "@/lib/profile-nav";

describe("profile navigation copy", () => {
  it.each([
    ["en-ZA", enZA],
    ["af", af],
  ])("has a label for every section in %s", (_l, copy) => {
    for (const id of PROFILE_SECTIONS) {
      const label = (copy.record.profile.nav as Record<string, string>)[id];
      expect(label, id).toBeTruthy();
    }
  });
});
