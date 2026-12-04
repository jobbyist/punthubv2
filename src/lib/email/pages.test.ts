import { describe, expect, it } from "vitest";

import { allRows, batches } from "./pages";

describe("paged reads", () => {
  const rows = Array.from({ length: 2500 }, (_, i) => i);
  it("reads past the first page", async () => {
    const out = await allRows(async (from, to) => ({
      data: rows.slice(from, to + 1),
      error: null,
    }));
    expect(out).toHaveLength(2500);
  });
  it("throws instead of returning a partial list", async () => {
    await expect(allRows(async () => ({ data: null, error: { message: "boom" } }))).rejects.toThrow(
      "boom",
    );
  });
  it("splits id lists", () => {
    expect(batches(rows.slice(0, 250)).map((b) => b.length)).toEqual([100, 100, 50]);
  });
});
