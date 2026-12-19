import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { buildLinkTargets } from "@/lib/newsroom-links";
import { parseArticleBody } from "@/lib/newsroom-layout";
import {
  articleJsonLd,
  autoLinkBlocks,
  clip,
  isThin,
  mentionedTargets,
  metaDescription,
  pageTitle,
  publicTags,
  relatedArticles,
  SEO_CHECK_CODES,
  seoChecks,
  wordCount,
} from "@/lib/newsroom-seo";

const targets = buildLinkTargets(
  [
    { name: "Orlando Pirates", slug: "orlando-pirates" },
    { name: "AmaZulu FC", slug: "amazulu" },
    { name: "Richards Bay", slug: "richards-bay" },
  ],
  [
    { name: "Betway Premiership", path: "/competitions/betway-premiership" },
    { name: "UEFA Champions League", path: "/competitions/uefa-champions-league" },
    { name: "CAF Champions League", path: "/competitions/caf-champions-league" },
  ],
);

describe("wordCount / isThin", () => {
  it("counts readable words only", () => {
    const body =
      "## Heading here\n\n![Alt text](/newsroom/a.png)\n\nOne two [three](/teams/x) **four**.\n\n- five";
    expect(wordCount(body)).toBe(7);
  });
  it("flags articles under 200 words", () => {
    expect(isThin("word ".repeat(199))).toBe(true);
    expect(isThin("word ".repeat(200))).toBe(false);
  });
});

describe("titles and descriptions", () => {
  it("adds the brand only when the title still fits", () => {
    expect(pageTitle({ title: "Pirates draw", seo_title: null })).toBe("Pirates draw | Puntr");
    const long = "A".repeat(30) + " " + "B".repeat(30);
    expect(pageTitle({ title: long, seo_title: null })).toBe(long);
    expect(pageTitle({ title: "x", seo_title: "Puntr guide" })).toBe("Puntr guide");
  });
  it("prefers a real SEO description and clips at a word boundary", () => {
    expect(metaDescription({ excerpt: "Standfirst text.", seo_description: "Too short" })).toBe(
      "Standfirst text.",
    );
    const long = "word ".repeat(60);
    const d = metaDescription({ excerpt: long, seo_description: null });
    expect(d.length).toBeLessThanOrEqual(160);
    expect(d.endsWith("…")).toBe(true);
    expect(clip("short", 10)).toBe("short");
  });
});

describe("publicTags", () => {
  it("drops internal test tags and duplicates", () => {
    expect(publicTags(["PSL", "psl", "gemini-comparison", " pirates "])).toEqual([
      "psl",
      "pirates",
    ]);
  });
});

describe("buildLinkTargets", () => {
  it("adds short names and drops ambiguous ones", () => {
    const names = targets.map((t) => t.name);
    expect(names).toContain("AmaZulu");
    expect(names).toContain("Champions League");
    // "Champions League" on its own means the UEFA one; CAF keeps its full name only.
    expect(targets.find((t) => t.name === "Champions League")?.href).toBe(
      "/competitions/uefa-champions-league",
    );
    const dupes = buildLinkTargets(
      [
        { name: "United", slug: "a" },
        { name: "United", slug: "b" },
      ],
      [],
    );
    expect(dupes).toEqual([]);
    const words = buildLinkTargets(
      [
        { name: "Paris FC", slug: "paris-fc" },
        { name: "Nice", slug: "nice" },
      ],
      [],
    ).map((t) => t.name);
    expect(words).toEqual(["Paris FC"]);
  });
});

describe("autoLinkBlocks", () => {
  it("links the first mention of each team and league in text, not headings", () => {
    const blocks = parseArticleBody(
      "## Orlando Pirates held\n\nOrlando Pirates drew with Richards Bay in the Betway Premiership. Orlando Pirates stay second.\n\n- AmaZulu won",
    );
    const { blocks: out, linked } = autoLinkBlocks(blocks, targets);
    expect(out[0]).toEqual({ type: "h2", text: "Orlando Pirates held" });
    expect(out[1]).toEqual({
      type: "p",
      text: "[Orlando Pirates](/teams/orlando-pirates) drew with [Richards Bay](/teams/richards-bay) in the [Betway Premiership](/competitions/betway-premiership). Orlando Pirates stay second.",
    });
    expect(out[2]).toEqual({ type: "ul", items: ["[AmaZulu](/teams/amazulu) won"] });
    expect(linked.map((l) => l.href)).toHaveLength(4);
  });
  it("leaves existing links, bold text and partial words alone and respects the cap", () => {
    const blocks = parseArticleBody(
      "See [Orlando Pirates](/teams/orlando-pirates) and **Richards Bay**. Richards Bayside. Betway Premiership.",
    );
    const { blocks: out } = autoLinkBlocks(blocks, targets, 1);
    expect(out[0]).toEqual({
      type: "p",
      text: "See [Orlando Pirates](/teams/orlando-pirates) and **Richards Bay**. Richards Bayside. [Betway Premiership](/competitions/betway-premiership).",
    });
  });
  it("prefers the longest name", () => {
    const { blocks: out } = autoLinkBlocks(
      parseArticleBody("The CAF Champions League and the UEFA Champions League."),
      targets,
    );
    expect(out[0]).toEqual({
      type: "p",
      text: "The [CAF Champions League](/competitions/caf-champions-league) and the [UEFA Champions League](/competitions/uefa-champions-league).",
    });
  });
});

describe("relatedArticles", () => {
  it("ranks shared tags above category and recency", () => {
    const a = { slug: "a", category: "breaking", tags: ["pirates"], published_at: "2026-12-10" };
    const list = [
      { slug: "b", category: "breaking", tags: [], published_at: "2026-12-10" },
      { slug: "c", category: "editorial", tags: ["pirates"], published_at: "2026-12-01" },
      { slug: "a", category: "breaking", tags: ["pirates"], published_at: "2026-12-10" },
    ];
    expect(relatedArticles(a, list).map((x) => x.slug)).toEqual(["c", "b"]);
  });
});

describe("articleJsonLd and seoChecks", () => {
  const article = {
    slug: "pirates-draw",
    title: "Pirates draw",
    excerpt: "Orlando Pirates drew 0-0 with Richards Bay on Tuesday night in the league.",
    seo_title: null,
    seo_description: null,
    body: "## What happened\n\nOrlando Pirates drew with Richards Bay.",
    category: "breaking",
    author_name: "The Puntr team",
    published_at: "2026-12-17T08:00:00Z",
    updated_at: null,
    tags: ["pirates", "gemini-comparison"],
    cover_image_url: null,
  };
  it("builds NewsArticle data with images, word count and the teams it is about", () => {
    const ld = articleJsonLd(article, {
      shareImage: "https://puntr.co.za/og/puntr.png",
      categoryLabel: "Breaking",
      mentions: mentionedTargets(article.body, targets),
    });
    expect(ld.image).toEqual([
      "https://puntr.co.za/og/puntr.png",
      "https://puntr.co.za/api/newsroom-cover/pirates-draw",
    ]);
    expect(ld.wordCount).toBe(8);
    expect(ld.author["@type"]).toBe("Organization");
    expect(ld.keywords).toBe("pirates");
    expect(ld.about?.map((x) => x.name)).toEqual(["Orlando Pirates", "Richards Bay"]);
  });
  it("lists what to fix before publishing", () => {
    const codes = seoChecks(article, parseArticleBody(article.body), targets).map((c) => c.code);
    expect(codes).toEqual(["seo_title_missing", "thin", "no_images", "few_tags"]);
  });
});

describe("admin copy", () => {
  it("has a message for every search check", () => {
    const admin = JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", "en-ZA", "admin.json"), "utf8"),
    ) as { desk: { seo: Record<string, string> } };
    for (const code of SEO_CHECK_CODES) expect(admin.desk.seo[code], code).toBeTruthy();
  });
});
