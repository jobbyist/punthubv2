import { describe, expect, it } from "vitest";

import { ingestKey } from "./authorisation";

describe("ingestKey", () => {
  it("accepts only a well formed bearer ingestion key", () => {
    const key = `pfk_${"a1".repeat(32)}`;
    expect(ingestKey(`Bearer ${key}`)).toBe(key);
    expect(ingestKey(key)).toBeNull();
    expect(ingestKey("Bearer abc")).toBeNull();
    expect(ingestKey(null)).toBeNull();
  });
});
