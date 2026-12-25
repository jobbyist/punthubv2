import { describe, expect, it } from "vitest";

import { namesMatch } from "./delete-league";

describe("typing the league name to delete it", () => {
  it("accepts the name whatever the capitals and spacing", () => {
    expect(namesMatch("  friday  five-a-side ", "Friday Five-a-side")).toBe(true);
  });

  it("refuses anything else, and nothing typed", () => {
    for (const typed of ["", "Friday", "Friday Five-a-sid", "delete"])
      expect(namesMatch(typed, "Friday Five-a-side"), typed).toBe(false);
  });
});
