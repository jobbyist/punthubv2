import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { parseArticleBody } from "@/lib/newsroom-layout";

import {
  AUTO_COMPETITIONS,
  AUTO_THEMES,
  autoImagePath,
  competitionFor,
  themeForHeading,
  withSectionImages,
} from "./images";

const BODY = [
  "Mamelodi Sundowns beat Polokwane City 3-0 on Saturday.",
  "## Sundowns take control early",
  "",
  "They scored twice before half-time.",
  "## What the table shows",
  "",
  "Sundowns lead by four points.",
  "## The numbers behind the run",
  "",
  "They have scored 30 goals.",
  "## What comes next",
  "",
  "Sundowns host Chiefs next.",
  "## One more section",
  "",
  "A fifth section gets no card.",
].join("\n");

describe("section images for AI-written articles", () => {
  it("has a card file for every competition and kind of section", () => {
    for (const c of AUTO_COMPETITIONS)
      for (const t of AUTO_THEMES)
        expect(existsSync(join(process.cwd(), "public", autoImagePath(c, t)))).toBe(true);
  });
  it("chooses the competition from the beat, then from the text", () => {
    expect(competitionFor("Breaking News: English Premier League", "Arsenal won again")).toBe(
      "epl",
    );
    // A Premier League day that produced a Betway Premiership story gets Betway Premiership cards.
    expect(
      competitionFor("Breaking News: English Premier League", "Chippa beat Kaizer Chiefs"),
    ).toBe("psl");
    expect(
      competitionFor("Breaking News: UEFA Champions League", "Pirates in the CAF Champions League"),
    ).not.toBe("ucl");
    expect(competitionFor("Breaking News: English Premier League", "No names at all")).toBe("epl");
    expect(
      competitionFor(
        "Sports Intelligence: UEFA Champions League",
        "Real Madrid lead; Arsenal and Liverpool follow",
      ),
    ).toBe("ucl");
    expect(
      competitionFor("Sports Intelligence: South African football", "Betway Premiership leaders"),
    ).toBe("psl");
    expect(competitionFor("", "Orlando Pirates in the CAF Champions League")).toBe("sa");
    expect(competitionFor("", "Arsenal top the Premier League")).toBe("epl");
    expect(competitionFor("", "No competition named")).toBe("sa");
  });
  it("matches headings to kinds of section", () => {
    expect(themeForHeading("What comes next")).toBe("next");
    expect(themeForHeading("What the table shows")).toBe("table");
    expect(themeForHeading("Pressing is only the start")).toBe("tactics");
    expect(themeForHeading("Tau returns to the squad")).toBe("news");
    expect(themeForHeading("Something else")).toBeNull();
  });
  it("puts one card under each heading, at most four, never the same twice, and the parser renders them", () => {
    const body = withSectionImages(BODY, { competition: "psl", reviewed: true });
    const blocks = parseArticleBody(body);
    const images = blocks.flatMap((b) => (b.type === "img" ? [b] : []));
    expect(images).toHaveLength(4);
    expect(new Set(images.map((i) => i.src)).size).toBe(4);
    expect(images[1]?.src).toBe("/newsroom/sections/auto/psl-table.png");
    expect(images.every((i) => i.alt.startsWith("Betway Premiership section card"))).toBe(true);
    // Every image sits straight after a heading.
    blocks.forEach((b, i) => {
      if (b.type === "img") expect(blocks[i - 1]?.type).toBe("h2");
    });
    // The text is unchanged apart from the image lines.
    const textOnly = (s: string) =>
      s
        .split("\n")
        .filter((l) => l.trim() && !l.startsWith("!["))
        .join("\n");
    expect(textOnly(body)).toBe(textOnly(BODY));
  });
  it("uses the fact-check card only when the review ran, and leaves a body that has images alone", () => {
    const plain = "Intro.\n\n## Something else\n\nText.";
    expect(withSectionImages(plain, { competition: "epl", reviewed: true })).toContain(
      "epl-checked.png",
    );
    expect(withSectionImages(plain, { competition: "epl", reviewed: false })).not.toContain(
      "checked",
    );
    const already = "Intro.\n\n## A\n\n![x](/newsroom/a.png)\n\nText.";
    expect(withSectionImages(already, { competition: "epl", reviewed: true })).toBe(already);
  });
});
