import { describe, expect, it } from "vitest";

import { dotGrid } from "./share";

describe("dotGrid", () => {
  it("fits every week inside the picture", () => {
    for (const shape of ["square", "story"] as const)
      for (const count of [5, 9, 20, 27, 48, 70]) {
        const { columns, size, gap } = dotGrid(count, shape);
        expect(columns * size + (columns - 1) * gap).toBeLessThanOrEqual(936.01);
        // Three rows of callers share the picture: about 185px and 390px of height each for the dots.
        const lines = Math.ceil(count / columns);
        expect(lines * size + (lines - 1) * Math.min(gap, size * 0.4)).toBeLessThanOrEqual(
          shape === "square" ? 185 : 390,
        );
      }
  });
});
