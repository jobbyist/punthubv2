import { describe, expect, it } from "vitest";

import { isAdultOn, validDob } from "./dob";

const now = new Date("2026-12-05T10:00:00Z");

describe("date of birth", () => {
  it("accepts real dates only", () => {
    expect(validDob("1990-02-28", now)).toBe(true);
    expect(validDob("1990-02-30", now)).toBe(false);
    expect(validDob("2027-01-01", now)).toBe(false);
  });

  it("turns 18 on the birthday, not before", () => {
    expect(isAdultOn("2008-12-05", now)).toBe(true);
    expect(isAdultOn("2008-12-06", now)).toBe(false);
  });
});
