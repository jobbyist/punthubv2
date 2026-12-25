import { describe, expect, it } from "vitest";

import { clampTabPosition, puntAiTabHiddenOn } from "@/lib/punt-ai-ui";

describe("PUNT AI tab", () => {
  it("stays off sign-up, payment, legal and help pages", () => {
    for (const path of [
      "/about",
      "/join",
      "/pricing",
      "/privacy",
      "/privacy/request",
      "/account/security",
    ])
      expect(puntAiTabHiddenOn(path)).toBe(true);
    for (const path of ["/", "/fixtures", "/match/abc", "/joint", "/aboutus", "/punt-ai"])
      expect(puntAiTabHiddenOn(path)).toBe(false);
  });

  it("keeps a dragged position on screen", () => {
    expect(clampTabPosition(0)).toBe(0.18);
    expect(clampTabPosition(1)).toBe(0.72);
    expect(clampTabPosition(Number.NaN)).toBe(0.5);
  });
});
