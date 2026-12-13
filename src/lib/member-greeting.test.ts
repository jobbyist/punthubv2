import { describe, expect, it } from "vitest";

import { memberGreeting, welcomeBody } from "@/lib/member-greeting";
import af from "@/locales/af/quests.json";
import en from "@/locales/en-ZA/quests.json";

const has = (copy: object, key: string) =>
  typeof key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], copy) ===
  "string";

describe("memberGreeting", () => {
  it("uses South African time for the eyebrow", () => {
    // 10:30 UTC is 12:30 in Johannesburg.
    expect(memberGreeting(false, new Date("2026-12-06T10:30:00Z")).eyebrow).toBe(
      "welcome.partOfDay.afternoon",
    );
  });
  it("has copy for every greeting in both languages", () => {
    const keys = [memberGreeting(true, new Date())] as { eyebrow: string; title: string }[];
    for (const hour of ["06", "11", "20"])
      keys.push(memberGreeting(false, new Date(`2026-12-06T${hour}:00:00Z`)));
    for (const k of keys.flatMap((x) => [x.eyebrow, x.title]))
      for (const copy of [en, af]) expect(has(copy, k), k).toBe(true);
  });
});

describe("welcomeBody", () => {
  const locales = [
    ["en-ZA", en],
    ["af", af],
  ] as const;

  it("asks for a first pick only when the member has none", () => {
    expect(welcomeBody(0)).toEqual({ key: "welcome.body", count: 0 });
    expect(welcomeBody(3)).toEqual({ key: "welcome.bodyPicks", count: 3 });
    expect(welcomeBody(null)).toBeNull();
  });

  it("has copy for every line in en-ZA and af, and never says first pick once picks exist", () => {
    for (const [locale, q] of locales) {
      expect(has(q, "welcome.body"), locale).toBe(true);
      for (const form of ["one", "other"]) {
        const line = (q.welcome as Record<string, string>)[`bodyPicks_${form}`] ?? "";
        expect(line, `${locale} ${form}`).toContain("{{count}}");
        expect(line).not.toMatch(/first pick|eerste keuse/i);
      }
    }
  });
});
