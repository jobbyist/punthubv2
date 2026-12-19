import { describe, expect, it } from "vitest";

import enCommon from "@/locales/en-ZA/common.json";
import afCommon from "@/locales/af/common.json";

import { issueContentError } from "./npi-issue";
import { NPI_FEATURE_KEYS, NPI_FEATURES, isNpiFeature } from "./npi-features";

describe("NO PUNT INTENDED. feature cards", () => {
  it("has a title, line and button in both languages for every feature, and site paths only", () => {
    for (const k of NPI_FEATURE_KEYS) {
      for (const c of [enCommon, afCommon]) {
        const f = (
          c.npi.mag.feature as unknown as Record<
            string,
            { title: string; line: string; cta: string }
          >
        )[k];
        expect(f?.title, k).toBeTruthy();
        expect(f?.line, k).toBeTruthy();
        expect(f?.cta, k).toBeTruthy();
      }
      expect(NPI_FEATURES[k].to).toMatch(/^\/[a-z-]+$/);
    }
    expect(isNpiFeature("matchday")).toBe(true);
    expect(isNpiFeature("toString")).toBe(false);
  });

  it("rejects an unknown feature or an over-long line in admin content", () => {
    const base = {
      subtitle: "s",
      pillar: "p",
      byline: "b",
      cover: "/npi/a.png",
      coverAlt: "a",
      shareImage: "/npi/b.png",
      seoTitle: "t",
      seoDescription: "d",
      editorNote: ["n"],
      quiz: [],
      glossary: [],
      next: { volume: 2, title: "t", body: "b" },
    };
    const withBlock = (b: unknown) => ({
      ...base,
      sections: [{ id: "intro", kicker: "k", title: "t", blocks: [b] }],
    });
    expect(issueContentError(withBlock({ type: "feature", feature: "leagues" }))).toBeNull();
    expect(issueContentError(withBlock({ type: "feature", feature: "casino" }))).toMatch(/feature/);
    expect(
      issueContentError(withBlock({ type: "feature", feature: "leagues", text: "x".repeat(201) })),
    ).toMatch(/200/);
  });
});
