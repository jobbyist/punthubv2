import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  DUEL_PREVIEW_CHARS,
  DUEL_PREVIEW_ERRORS,
  DUEL_PREVIEW_HIDDEN,
  DUEL_PREVIEW_TOP_UP,
  previewExcerpt,
  previewOutcome,
} from "./duel-preview";
import { flattenStrings } from "./translations";

const locale = (lang: string, ns: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", lang, `${ns}.json`), "utf8"),
    ),
  );

describe("previewExcerpt", () => {
  it("returns a short write-up untouched", () => {
    expect(previewExcerpt("Short and sweet.")).toEqual({ text: "Short and sweet.", cut: false });
  });

  it("keeps whole paragraphs that fit", () => {
    const first = "A".repeat(200);
    const second = "B".repeat(150);
    const third = "C".repeat(300);
    const result = previewExcerpt(`${first}\n\n${second}\n\n${third}`);
    expect(result.cut).toBe(true);
    expect(result.text).toBe(`${first}\n\n${second}`);
  });

  it("cuts a long first paragraph at a full sentence", () => {
    const sentence = "Both sides come into this with decent form. ";
    const result = previewExcerpt(sentence.repeat(30));
    expect(result.cut).toBe(true);
    expect(result.text.length).toBeLessThanOrEqual(DUEL_PREVIEW_CHARS);
    expect(result.text.endsWith(".")).toBe(true);
  });

  it("keeps the headline and whole bullets, and leaves source numbers out of the short version", () => {
    const answer = [
      "Fifth hosts sixth in Jeddah [1][2]",
      "",
      `- **Form:** ${"solid run at home ".repeat(8)}[1]`,
      `- **Team news:** ${"no confirmed line-ups yet ".repeat(8)}[2]`,
      `- **Watch:** ${"the striker is in form ".repeat(8)}[2]`,
    ].join("\n");
    const result = previewExcerpt(answer);
    expect(result.cut).toBe(true);
    expect(result.text.startsWith("Fifth hosts sixth in Jeddah\n\n- **Form:**")).toBe(true);
    expect(result.text).toContain("**Team news:**");
    expect(result.text).not.toContain("**Watch:**");
    expect(result.text).not.toMatch(/\[\d+\]/);
    expect(result.text.length).toBeLessThanOrEqual(DUEL_PREVIEW_CHARS);
  });

  it("cuts at a word when there is no sentence end, and never leaves half a bold marker", () => {
    const result = previewExcerpt(`**${"word ".repeat(200)}`);
    expect(result.cut).toBe(true);
    expect(result.text.endsWith("word")).toBe(true);
    expect(result.text.match(/\*\*/g)?.length ?? 0).toBe(0);
  });
});

describe("duel preview copy and codes", () => {
  it("every error code the preview shows has copy in English and Afrikaans", () => {
    for (const lang of ["en-ZA", "af"]) {
      const strings = locale(lang, "punt-ai");
      for (const code of DUEL_PREVIEW_ERRORS)
        expect(strings[`writeup.error.${code}`], `${lang} ${code}`).toBeTruthy();
    }
  });

  it("hides, opens the top-up sheet or explains, one of the three for every refusal", () => {
    for (const code of DUEL_PREVIEW_HIDDEN) expect(previewOutcome(code)).toBe("hide");
    for (const code of DUEL_PREVIEW_TOP_UP) expect(previewOutcome(code)).toBe("topUp");
    for (const code of DUEL_PREVIEW_ERRORS) expect(previewOutcome(code)).toBe(code);
    expect(previewOutcome("something_new")).toBe("unavailable");
  });

  it("has the same preview keys in English and Afrikaans", () => {
    const keys = (lang: string) =>
      Object.keys(locale(lang, "duels"))
        .filter((k) => k.startsWith("preview."))
        .sort();
    expect(keys("af")).toEqual(keys("en-ZA"));
    expect(keys("en-ZA").length).toBeGreaterThan(4);
  });

  it("never implies profit or certainty, and never says Predictions or another AI name", () => {
    const banned =
      /\b(sure|guarantee[ds]?|value bet|earn more|win money|#1|predictions|gemini|chatgpt|openai)\b/i;
    for (const lang of ["en-ZA", "af"])
      for (const [key, value] of Object.entries(locale(lang, "duels")))
        if (key.startsWith("preview.")) expect(value, `${lang} ${key}`).not.toMatch(banned);
  });

  it("names PUNT AI and shows the price before the tap", () => {
    const en = locale("en-ZA", "duels");
    expect(en["preview.title"]).toContain("PUNT AI");
    expect(en["preview.open_other"]).toContain("{{count}} credits");
  });
});
