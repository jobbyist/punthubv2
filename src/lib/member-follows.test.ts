import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { followErrorCode } from "./member-follows";
import { FEED_SORTS, FOLLOW_BATCH, chunk, mergeNewest } from "./pick-data";
import { flattenStrings } from "./translations";

const load = (code: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", code, "community.json"), "utf8"),
    ),
  );

describe("member follows", () => {
  it("maps the database follow cap to its own message", () => {
    expect(followErrorCode("P0001: follow_limit")).toBe("limit");
    expect(followErrorCode("permission denied")).toBe("generic");
    expect(followErrorCode(undefined)).toBe("generic");
  });

  it.each(["en-ZA", "af"])("has %s copy for every feed tab and empty state", (code) => {
    const copy = load(code);
    for (const s of FEED_SORTS) {
      expect(copy[`tabs.${s}`], `tabs.${s}`).toBeTruthy();
      expect(copy[`feed.empty.${s}`], `feed.empty.${s}`).toBeTruthy();
    }
    expect(copy["follow.followers_one"]).toBeTruthy();
    expect(copy["follow.followers_other"]).toBeTruthy();
  });

  it("reads follows in URL-safe batches and keeps the newest picks overall", () => {
    const ids = Array.from({ length: 500 }, (_, i) => `id-${i}`);
    const batches = chunk(ids, FOLLOW_BATCH);
    expect(batches).toHaveLength(5);
    expect(batches.flat()).toEqual(ids);
    const merged = mergeNewest(
      [
        [{ created_at: "2026-12-19T10:00:00Z" }, { created_at: "2026-12-18T10:00:00Z" }],
        [{ created_at: "2026-12-19T12:00:00Z" }],
      ],
      2,
    );
    expect(merged.map((m) => m.created_at)).toEqual([
      "2026-12-19T12:00:00Z",
      "2026-12-19T10:00:00Z",
    ]);
  });
});
