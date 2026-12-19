import { describe, expect, it } from "vitest";

import { isInternalPath, parseInline, stripInline } from "./newsroom-inline";

describe("parseInline", () => {
  it("keeps plain text as one token", () => {
    expect(parseInline("Hello world")).toEqual([{ type: "text", text: "Hello world" }]);
  });

  it("finds internal links and bold runs", () => {
    expect(parseInline("Open [Mini-Leagues](/leagues) and **lock** a pick.")).toEqual([
      { type: "text", text: "Open " },
      { type: "link", text: "Mini-Leagues", href: "/leagues" },
      { type: "text", text: " and " },
      { type: "strong", text: "lock" },
      { type: "text", text: " a pick." },
    ]);
  });

  it("never turns an off-site or script link into a link", () => {
    for (const href of [
      "https://example.com",
      "//example.com",
      "javascript:alert(1)",
      "/a b",
      "/x\\y",
    ]) {
      const tokens = parseInline(`[x](${href})`);
      expect(tokens.every((t) => t.type === "text")).toBe(true);
    }
  });

  it("allows query strings and fragments on site paths", () => {
    expect(isInternalPath("/pricing#annual-pass")).toBe(true);
    expect(isInternalPath("/slips?tab=new")).toBe(true);
  });

  it("strips markup", () => {
    expect(stripInline("See [Pricing](/pricing), **R99** a month.")).toBe(
      "See Pricing, R99 a month.",
    );
  });
});
