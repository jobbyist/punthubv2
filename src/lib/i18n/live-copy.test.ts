import i18next from "i18next";
import { describe, expect, it } from "vitest";

import { buildResources } from "./index";
import { applyLiveCopy, LIVE_COPY } from "./live-copy";

describe("live copy", () => {
  it("only overrides keys that exist in the base en-ZA bundle", () => {
    const base = buildResources()["en-ZA"] as Record<string, Record<string, unknown>>;
    const walk = (
      o: Record<string, unknown>,
      b: Record<string, unknown> | undefined,
      path: string,
    ) => {
      for (const [k, v] of Object.entries(o)) {
        expect(b && k in b, `${path}.${k} missing in base locale`).toBe(true);
        if (v && typeof v === "object")
          walk(v as Record<string, unknown>, b?.[k] as Record<string, unknown>, `${path}.${k}`);
      }
    };
    for (const [ns, bundle] of Object.entries(LIVE_COPY["en-ZA"]!)) walk(bundle, base[ns], ns);
  });

  it("swaps the strings in the store when applied", async () => {
    const i = i18next.createInstance();
    await i.init({
      lng: "en-ZA",
      resources: buildResources(),
      ns: ["home"],
      defaultNS: "home",
      initAsync: false,
    });
    expect(i.t("hero.cta.join")).toBe("Become a Founding Member");
    applyLiveCopy(i);
    expect(i.t("hero.cta.join")).toBe("Join Puntr free");
  });

  it("never implies founding sign-ups are open", () => {
    expect(JSON.stringify(LIVE_COPY)).not.toMatch(
      /sign-ups are open|Claim a Founding|Become a Founding/,
    );
  });
});
