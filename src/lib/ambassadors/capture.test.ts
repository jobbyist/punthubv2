import { describe, expect, it } from "vitest";

import { isClick, refFrom } from "./capture";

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

describe("isClick", () => {
  it("rejects edited browser storage", () => {
    expect(isClick({ id: "x", code: "A", at: 1 })).toBe(false);
    expect(isClick(null)).toBe(false);
    expect(isClick({ id: "00000000-0000-4000-8000-000000000000", code: "A", at: 1 })).toBe(true);
  });
});
