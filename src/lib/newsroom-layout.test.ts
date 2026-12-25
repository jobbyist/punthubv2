import { describe, expect, it } from "vitest";

import { articleAdBreaks, coverSrc, isSameOriginImage, parseArticleBody } from "./newsroom-layout";

const p = (n: number) => Array.from({ length: n }, () => ({ type: "p" }));

describe("articleAdBreaks", () => {
  it("spaces units through a long article, three at most", () => {
    expect(articleAdBreaks(p(30))).toEqual([3, 8, 13]);
  });
  it("gives a short article one unit before its last block", () => {
    expect(articleAdBreaks(p(2))).toEqual([1]);
    expect(articleAdBreaks(p(1))).toEqual([]);
  });
  it("never puts an ad straight under an article image", () => {
    const blocks = [...p(2), { type: "h2" }, { type: "img" }, ...p(3)];
    expect(articleAdBreaks(blocks)).toEqual([5]);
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

describe("parseArticleBody", () => {
  it("reads headings, lists, paragraphs and images between sections", () => {
    const body =
      "Intro line.\n\n## Matchday\n\n![Live scores on Puntr](/newsroom/live.png)\n\n- **One:** a\n- Two\n\nLast words.";
    expect(parseArticleBody(body)).toEqual([
      { type: "p", text: "Intro line." },
      { type: "h2", text: "Matchday" },
      { type: "img", src: "/newsroom/live.png", alt: "Live scores on Puntr" },
      { type: "ul", items: ["**One:** a", "Two"] },
      { type: "p", text: "Last words." },
    ]);
  });
  it("splits a heading written straight above its text", () => {
    const body =
      "## Top up where you are\nWhen you need credits, pay through PayFast.\nIt takes a minute.";
    expect(parseArticleBody(body)).toEqual([
      { type: "h2", text: "Top up where you are" },
      { type: "p", text: "When you need credits, pay through PayFast. It takes a minute." },
    ]);
  });
  it("reads numbered lists and lists that follow a line of text", () => {
    const body =
      "## How it works\n1. **Start a league.** Name it.\n2. Share the link.\n\nPoints:\n- Correct: 3\n- Wrong: 0\nThat is all.";
    expect(parseArticleBody(body)).toEqual([
      { type: "h2", text: "How it works" },
      { type: "ol", start: 1, items: ["**Start a league.** Name it.", "Share the link."] },
      { type: "p", text: "Points:" },
      { type: "ul", items: ["Correct: 3", "Wrong: 0"] },
      { type: "p", text: "That is all." },
    ]);
  });
  it("reads an image line inside a block", () => {
    expect(parseArticleBody("## Section\n![Alt](/newsroom/sections/a.png)\nText.")).toEqual([
      { type: "h2", text: "Section" },
      { type: "img", src: "/newsroom/sections/a.png", alt: "Alt" },
      { type: "p", text: "Text." },
    ]);
  });
  it("keeps an off-site or unsafe image as plain text", () => {
    for (const src of [
      "https://evil.example/x.png",
      "//evil.example/x.png",
      "/a/../b.png",
      "/x.svg",
      "javascript:x",
    ])
      expect(parseArticleBody(`![x](${src})`)[0]!.type).toBe("p");
  });
  it("accepts only same-origin picture paths", () => {
    expect(isSameOriginImage("/newsroom/a-b_c.webp")).toBe(true);
    expect(isSameOriginImage("/newsroom//a.png")).toBe(false);
  });
});
