import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  DUEL_PREVIEW_CHARS,
  DUEL_PREVIEW_ERRORS,
  DUEL_PREVIEW_HIDDEN,
  previewExcerpt,
} from "./duel-preview";
import { flattenStrings } from "./translations";

const locale = (lang: string, ns: string) =>
  flattenStrings(
    JSON.parse(readFileSync(join(import.meta.dirname, "..", "locales", lang, `${ns}.json`), "utf8")),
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

  it("cuts at a word when there is no sentence end, and never leaves half a bold marker", () => {
    const result = previewExcerpt(`**${"word ".repeat(200)}`);
    expect(result.text.endsWith("…")).toBe(true);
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

  it("hidden codes and shown codes do not overlap", () => {
    for (const code of DUEL_PREVIEW_HIDDEN)
      expect((DUEL_PREVIEW_ERRORS as readonly string[]).includes(code)).toBe(false);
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
    const banned = /\b(sure|guarantee[ds]?|value bet|earn more|win money|#1|predictions|gemini|chatgpt|openai)\b/i;
    for (const lang of ["en-ZA", "af"])
      for (const [key, value] of Object.entries(locale(lang, "duels")))
        if (key.startsWith("preview.")) expect(value, `${lang} ${key}`).not.toMatch(banned);
  });

  it("names PUNT AI and states football only", () => {
    const en = locale("en-ZA", "duels");
    expect(en["preview.title"]).toContain("PUNT AI");
    expect(en["preview.footballOnly"]).toMatch(/football/i);
  });
});
