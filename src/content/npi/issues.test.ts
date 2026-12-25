import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  contentOf,
  implied,
  issueContentError,
  issueFromRow,
  issueScript,
  plainText,
  readingMinutes,
} from "@/lib/npi-issue";

import { BUNDLED_ISSUES } from ".";

describe.each(BUNDLED_ISSUES.map((i) => [i.volume, i] as const))(
  "NO PUNT INTENDED. Vol. %i",
  (_v, issue) => {
    it("passes the admin content check and round-trips through a row", () => {
      expect(issueContentError(contentOf(issue))).toBeNull();
      const back = issueFromRow({
        id: "x",
        volume: issue.volume,
        slug: issue.slug,
        title: issue.title,
        status: "published",
        published_at: issue.publishedAt,
        pdf_path: issue.pdfPath,
        audio_url: null,
        content: JSON.parse(JSON.stringify(contentOf(issue))),
      });
      expect(back.sections).toEqual(issue.sections);
    });

    it("has a cover, a share image and an image in every section, all in public", () => {
      const images = [
        issue.cover,
        issue.shareImage,
        ...issue.sections.flatMap((s) =>
          s.blocks.flatMap((b) => (b.type === "image" ? [b.src] : [])),
        ),
      ];
      for (const src of images)
        expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
      for (const s of issue.sections)
        expect(
          s.blocks.some((b) => b.type === "image"),
          s.id,
        ).toBe(true);
    });

    it("places at least three Puntr feature cards between paragraphs, never two in a row", () => {
      const features = issue.sections.flatMap((s) => s.blocks.filter((b) => b.type === "feature"));
      expect(features.length).toBeGreaterThanOrEqual(3);
      for (const s of issue.sections)
        s.blocks.forEach((b, i) => {
          if (b.type === "feature") expect(s.blocks[i - 1]?.type, s.id).not.toBe("feature");
        });
    });

    it("never uses banned profit wording and keeps the 18+ helpline", () => {
      const all = JSON.stringify(issue).toLowerCase();
      for (const banned of [
        "value bet",
        "guaranteed",
        "earn more",
        "win money",
        "sure thing",
        "#1",
      ])
        expect(all, banned).not.toContain(banned);
      expect(all).toContain("0800 006 008");
      expect(all).toContain("18 or older");
    });

    it("reads aloud as plain text in section order", () => {
      const script = issueScript(issue);
      expect(script[0]?.id).toBe("intro");
      expect(script.map((p) => p.id).slice(1)).toEqual(issue.sections.map((s) => s.id));
      for (const p of script) expect(p.text).not.toMatch(/\*\*|\]\(/);
      expect(readingMinutes(issue)).toBeGreaterThanOrEqual(5);
    });

    it("links only to internal paths", () => {
      for (const m of JSON.stringify(issue).matchAll(/\]\(([^)]+)\)/g))
        expect(m[1]).toMatch(/^\/[a-z-]+$/);
    });
  },
);

describe("worked numbers in Vol. 4 to Vol. 7", () => {
  const choose = (n: number, k: number): number =>
    k === 0 ? 1 : (choose(n, k - 1) * (n - k + 1)) / k;
  it("Vol. 4 streaks, sample size and prices", () => {
    const p = [12, 13, 14, 15].reduce((a, k) => a + choose(15, k), 0) / 2 ** 15;
    expect((p * 100).toFixed(1)).toBe("1.8");
    expect(Math.round(p * 1000)).toBe(18);
    const band = (n: number) => 1.96 * Math.sqrt(0.25 / n) * 100;
    expect([50 - band(20), 50 + band(20)].map(Math.round)).toEqual([28, 72]);
    expect([50 - band(100), 50 + band(100)].map(Math.round)).toEqual([40, 60]);
    expect([50 - band(400), 50 + band(400)].map(Math.round)).toEqual([45, 55]);
    expect(implied(1.3).toFixed(1)).toBe("76.9");
    expect(Math.round(70 * 10 * 1.3)).toBe(910);
    expect(40 * 10 * 3).toBe(1200);
    expect(Math.round(1 / (1 - 1 / 1.1))).toBe(11);
  });
  it("Vol. 5 stakes, margin and doubling up", () => {
    expect(1000 / 20).toBe(50);
    expect(Math.round(800 * (1 - 94.6 / 100))).toBe(43);
    const lost = (n: number) =>
      Array.from({ length: n }, (_, i) => 10 * 2 ** i).reduce((a, b) => a + b, 0);
    expect([lost(3), lost(5), lost(6)]).toEqual([70, 310, 630]);
    expect([10 * 2 ** 3, 10 * 2 ** 5, 10 * 2 ** 6]).toEqual([80, 320, 640]);
    expect(2 ** 6).toBe(64);
    expect(0.02 * 1500).toBe(30);
  });
  it("Vol. 6 xG sums and at-least-one-goal chances", () => {
    expect((0.79 + 0.45 + 0.3 + 0.56).toFixed(1)).toBe("2.1");
    expect((0.7 ** 3 * 100).toFixed(1)).toBe("34.3");
    expect(Math.round((1 - 0.7 ** 3) * 100)).toBe(66);
    expect((0.75 ** 4 * 100).toFixed(1)).toBe("31.6");
    expect(Math.round((1 - 0.75 ** 4) * 100)).toBe(68);
  });
  it("Vol. 7 derby market", () => {
    expect(implied(2.6).toFixed(1)).toBe("38.5");
    expect(implied(3).toFixed(1)).toBe("33.3");
    expect(implied(2.9).toFixed(1)).toBe("34.5");
    expect((implied(2.6) + implied(3) + implied(2.9)).toFixed(1)).toBe("106.3");
  });
});

describe("worked numbers in Vol. 2 and Vol. 3", () => {
  it("Vol. 2 price drift", () => {
    expect(implied(1.8).toFixed(1)).toBe("55.6");
    expect(implied(2).toFixed(1)).toBe("50.0");
    expect(implied(2.2).toFixed(1)).toBe("45.5");
  });
  it("Vol. 3 record and calibration", () => {
    expect(((54 / 120) * 100).toFixed(1)).toBe("45.0");
    expect(implied(2.3).toFixed(1)).toBe("43.5");
    expect(((19 / 40) * 100).toFixed(1)).toBe("47.5");
    expect(((18 / 30) * 100).toFixed(1)).toBe("60.0");
    expect(((7 / 10) * 100).toFixed(1)).toBe("70.0");
    expect(((36 / 80) * 100).toFixed(0)).toBe("45");
  });
  it("plainText strips markup", () => {
    expect(plainText("Open the [Matchday Hub](/discover) **now**")).toBe(
      "Open the Matchday Hub now",
    );
  });
});
