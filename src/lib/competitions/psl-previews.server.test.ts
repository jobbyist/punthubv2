import { describe, expect, it } from "vitest";

import { needsPreview } from "./psl-previews.server";

describe("PSL preview refresh", () => {
  const now = new Date("2026-12-19T10:00:00Z");
  it("writes a preview when there is none or it is over a day old", () => {
    expect(needsPreview(null, now)).toBe(true);
    expect(needsPreview("not a date", now)).toBe(true);
    expect(needsPreview("2026-12-18T09:00:00Z", now)).toBe(true);
  });
  it("keeps a preview written within the last day", () => {
    expect(needsPreview("2026-12-18T11:00:00Z", now)).toBe(false);
  });
});
