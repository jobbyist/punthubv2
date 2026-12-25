import { describe, expect, it } from "vitest";

import { clampTabPosition, puntAiTabHiddenOn, tabTop } from "@/lib/punt-ai-ui";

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
    expect(clampTabPosition(-0.2)).toBe(0);
    expect(clampTabPosition(1.4)).toBe(1);
    expect(clampTabPosition(Number.NaN)).toBe(1);
    // Never over the header or the bottom bar, wherever it was dragged and however short the window is.
    expect(tabTop(0)).toBe("max(152px, min(0%, calc(100% - 238px)))");
    expect(tabTop(1)).toBe("max(152px, min(100%, calc(100% - 238px)))");
  });
});
