import { describe, expect, it } from "vitest";

import { answerHeadline, formatAnswer } from "./punt-ai-format";
import {
  isPuntrProductQuestion,
  isVerifiedSource,
  pickSources,
  researchQueries,
  resolveMyTeam,
} from "./punt-ai-research";

const hit = (url: string) => ({ url, title: url, excerpt: "text", publishedAt: null });

describe("PUNT AI research", () => {
  it("accepts verified publishers and rejects look-alikes and betting pages", () => {
    expect(isVerifiedSource("https://www.uefa.com/match")).toBe(true);
    expect(isVerifiedSource("https://uefa.com.example.net/match")).toBe(false);
    expect(isVerifiedSource("https://www.goal.com/en/betting/tips")).toBe(false);
    expect(isVerifiedSource("http://bbc.com/sport")).toBe(false);
  });

  it("keeps at most two pages per publisher", () => {
    expect(pickSources([1, 2, 3].map((n) => hit(`https://bbc.com/${n}`)))).toHaveLength(2);
  });

  it("researches fixtures and keeps Puntr questions in-house", () => {
    expect(isPuntrProductQuestion("What should I know about Hapoel Beer-Sheva vs Juventus?")).toBe(
      false,
    );
    expect(isPuntrProductQuestion("How does Puntr lock a pick?")).toBe(true);
  });

  it("carries the previous question into a short follow-up", () => {
    const queries = researchQueries({
      question: "Who is injured?",
      history: [{ question: "Preview Juventus vs Inter", answer: "" }],
      fixtureHints: [],
      today: "2026-12-04",
    });
    expect(queries[0]).toContain("Juventus vs Inter");
  });

  it("reads my team as the followed team", () => {
    expect(resolveMyTeam("How is my team doing?", "Chelsea")).toBe("How is Chelsea doing?");
  });
});

describe("PUNT AI formatting", () => {
  it("renders emphasis and leaves no asterisks or hashtags", () => {
    const lines = formatAnswer("## Form\n* **Juventus** are *flying* #ForzaJuve **");
    const text = lines.map((l) => l.map((s) => s.text).join("")).join("\n");
    expect(text).not.toMatch(/[*#]/);
    expect(lines[0]).toEqual([{ text: "Form", bold: true }]);
    expect(lines[1]).toContainEqual({ text: "Juventus", bold: true });
    expect(lines[1]).toContainEqual({ text: "flying", italic: true });
  });
});

describe("answer headline", () => {
  it("takes a short first line and leaves older answers alone", () => {
    expect(answerHeadline("Two starters out, one doubt.\n\nBoth are defenders. [1]")).toEqual({
      headline: "Two starters out, one doubt.",
      body: "Both are defenders. [1]",
    });
    const old = `${"A long opening paragraph that runs on. ".repeat(4)}\n\nMore.`;
    expect(answerHeadline(old)).toEqual({ headline: null, body: old });
    expect(answerHeadline("• One point here\n\nMore.").headline).toBeNull();
    expect(answerHeadline("Just one line.").headline).toBeNull();
  });
});
