import { describe, expect, it } from "vitest";

import { isOffshorePartner } from "./offshore";

describe("isOffshorePartner", () => {
  it("flags only partners listed with a foreign licence", () => {
    expect(isOffshorePartner("1xbet")).toBe(true);
    expect(isOffshorePartner("hollywoodbets")).toBe(false);
    expect(isOffshorePartner("unknown")).toBe(false);
    expect(isOffshorePartner(null)).toBe(false);
  });
});
