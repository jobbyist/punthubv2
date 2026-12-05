import { describe, expect, it } from "vitest";

import af from "@/locales/af/common.json";
import en from "@/locales/en-ZA/common.json";
import { FAVOURITE_SPORTS, favouriteSportLabel } from "@/lib/preferences";

describe("favourite sport labels", () => {
  it("has copy for every sport in both languages", () => {
    for (const locale of [en, af])
      for (const sport of FAVOURITE_SPORTS)
        expect((locale.sport as Record<string, string>)[favouriteSportLabel(sport)]).toBeTruthy();
  });
});
