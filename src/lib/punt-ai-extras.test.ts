import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { puntAiVersion } from "./punt-ai.logic";
import { matchThreads, splitForm, wrapLines } from "./punt-ai-extras";

const keys = (value: unknown, path = ""): string[] =>
  value && typeof value === "object"
    ? Object.entries(value).flatMap(([k, v]) => keys(v, `${path}.${k}`))
    : [path];

describe("PUNT AI extras", () => {
  it("finds form runs and leaves ordinary words alone", () => {
    expect(splitForm("Form: W D L W W lately").find((p) => p.form)?.form).toEqual([..."WDLWW"]);
    expect(splitForm("Wolves drew. WWW").some((p) => p.form)).toBe(false);
  });
  it("lists each match thread once, newest first", () => {
    const match = (id: string) => ({ id, home: "A", away: "B", competition: "C", kickoffAt: "" });
    const out = matchThreads([{ match: match("1") }, { match: match("2") }, { match: match("1") }]);
    expect(out.map((m) => m.id)).toEqual(["1", "2"]);
  });
  it("wraps and truncates share card text", () => {
    expect(wrapLines("one two three four", (l) => l.length <= 7, 2)).toEqual([
      "one two",
      "three …",
    ]);
  });
  it("changes the version number at 12:00 SAST on 11 December", () => {
    expect(puntAiVersion(Date.parse("2026-12-11T09:59:59Z"))).toBe("1.3.0 (beta)");
    expect(puntAiVersion(Date.parse("2026-12-11T10:00:00Z"))).toBe("1.3.1 (beta)");
  });
  it("keeps Afrikaans in step with English", () => {
    const read = (lang: string) =>
      keys(JSON.parse(readFileSync(`src/locales/${lang}/punt-ai.json`, "utf8"))).sort();
    expect(read("af")).toEqual(read("en-ZA"));
  });
});
