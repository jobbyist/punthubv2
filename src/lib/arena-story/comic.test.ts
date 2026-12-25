import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { comicPdf, pageText, wrap } from "./comic";
import type { StoryRun } from "./engine";
import { checkPack } from "./pack";
import { callsMade } from "./recap";
import { SAMPLE_PACK } from "./sample-pack";

const run = {
  title: "Sample episode",
  number: 1,
  seed: 3,
  steps: {},
  save: null,
  pack: SAMPLE_PACK,
  choices: { out: "p6", captain: "p2", m1: "a", m2: "a", m3: "a", m4: "a", m5: "a" },
} as unknown as StoryRun;

// The smallest JPEG: one grey dot.
const DOT = Uint8Array.from(
  atob(
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==",
  ),
  (c) => c.charCodeAt(0),
);

describe("Comic book", () => {
  it("wraps words to the width it is given", () => {
    expect(wrap((s) => s.length, "one two three four", 9)).toEqual(["one two", "three", "four"]);
    expect(wrap((s) => s.length, " ", 9)).toEqual([]);
  });
  it("tells screen readers what a page says, with the member's own names and result", () => {
    expect(pageText(run, 0)).toBe("Sample episode. Sample line.");
    expect(pageText(run, 1)).toBe("Sample caption. Sample speech from Player 2. GOAL! Your five");
  });
  it("leaves out the panels of the result that did not happen", () => {
    const lost = {
      ...run,
      choices: { ...run.choices, m1: "c", m2: "c", m3: "c", m4: "c", m5: "c" },
    };
    expect(pageText(lost, 1)).not.toContain("GOAL!");
  });
  it("goes by the saved score when the match can't be played again", () => {
    const choices = { out: "p6", captain: "p2" };
    expect(pageText({ ...run, choices, result: { us: 2, them: 1 } }, 1)).toContain("GOAL!");
    expect(pageText({ ...run, choices, result: { us: 1, them: 2 } }, 1)).not.toContain("GOAL!");
  });
  it("makes one A4 page for every drawing", async () => {
    const page = new Blob([DOT], { type: "image/jpeg" });
    const pdf = await comicPdf([page, page], "Sample comic");
    const read = await PDFDocument.load(await pdf.arrayBuffer());
    expect(read.getPageCount()).toBe(2);
    expect(read.getTitle()).toBe("Sample comic");
    expect(Math.round(read.getPage(0).getWidth())).toBe(595);
  });
  it("is checked with the rest of the episode", () => {
    const pack = structuredClone(SAMPLE_PACK);
    pack.comic!.pages[0]![0]!.w = 900;
    pack.comic!.cover.art[0]!.key = "nobody";
    expect(checkPack(pack)).toHaveLength(2);
  });
});

describe("Recap picture", () => {
  it("counts the calls that were made, never the last call that was not needed", () => {
    expect(callsMade(run)).toEqual({ brave: 0, steady: 0, trust: 5 });
  });
});
