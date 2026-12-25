import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { parseGuide, renderGuidePdf, wrapRuns } from "./guide-pdf";

describe("internal guide PDF", () => {
  it("reads sections, bullets, notes and tables", () => {
    const blocks = parseGuide(
      "## One\nText **bold**\n- item\n| A | B |\n|---|---|\n| 1 | 2 |\n> note\n!> careful",
    );
    expect(blocks.map((b) => b.kind)).toEqual(["h2", "p", "li", "table", "note", "warn"]);
    expect(blocks[3]).toEqual({
      kind: "table",
      rows: [
        ["A", "B"],
        ["1", "2"],
      ],
    });
  });

  it("wraps to the width and keeps bold words bold", () => {
    const lines = wrapRuns("aa **bb** cc", 5, 1, (t) => t.length);
    expect(
      lines.map((l) =>
        l
          .map((r) => r.text)
          .join("")
          .trim(),
      ),
    ).toEqual(["aa bb", "cc"]);
    expect(lines[0]!.find((r) => r.text === "bb")?.bold).toBe(true);
  });

  it("makes a PDF with a cover and pages", async () => {
    const font = (f: string) => readFileSync(`public/fonts/guide/${f}.ttf`);
    const bytes = await renderGuidePdf(
      {
        title: "Test guide",
        summary: "S",
        version: "1.0",
        date: "Today",
        body: "## A\nB\n## C\nD",
      },
      {
        display: font("Montserrat-ExtraBold"),
        regular: font("Inter-Regular"),
        bold: font("Inter-Bold"),
        logo: readFileSync("public/brand/puntr-wordmark-dark.png"),
      },
    );
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  });
});
