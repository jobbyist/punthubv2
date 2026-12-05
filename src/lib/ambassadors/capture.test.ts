import { describe, expect, it } from "vitest";

import { refFrom } from "./capture";

describe("refFrom", () => {
  it("reads and normalises an ambassador code", () => {
    expect(refFrom("?ref=queenofboom&utm_campaign=x")).toBe("QUEENOFBOOM");
  });
  it("ignores missing or malformed codes", () => {
    expect(refFrom("")).toBeNull();
    expect(refFrom("?ref=a")).toBeNull();
    expect(refFrom("?ref=<script>")).toBeNull();
  });
});
