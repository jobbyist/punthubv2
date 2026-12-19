import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { followErrorCode } from "./member-follows";
import { FEED_SORTS } from "./pick-data";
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
});
