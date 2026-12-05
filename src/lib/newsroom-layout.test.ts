import { describe, expect, it } from "vitest";

import { articleAdBreaks, coverSrc } from "./newsroom-layout";

const p = (n: number) => Array.from({ length: n }, () => ({ type: "p" }));

describe("articleAdBreaks", () => {
  it("spaces units through a long article, three at most", () => {
    expect(articleAdBreaks(p(30))).toEqual([3, 8, 13]);
  });
  it("gives a short article one unit before its last block", () => {
    expect(articleAdBreaks(p(2))).toEqual([1]);
    expect(articleAdBreaks(p(1))).toEqual([]);
  });
  it("never separates a heading from its text", () => {
    const blocks = [...p(2), { type: "h2" }, ...p(3)];
    expect(articleAdBreaks(blocks)).toEqual([4]);
  });
});

describe("coverSrc", () => {
  it("falls back to the drawn cover", () => {
    expect(coverSrc({ slug: "a", cover_image_url: null })).toBe("/api/newsroom-cover/a");
  });
});
