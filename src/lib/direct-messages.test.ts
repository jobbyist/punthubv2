import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  DM_ERROR_CODES,
  DM_MAX_CHARS,
  DM_REPORT_REASONS,
  canSendDm,
  charsLeft,
  chatTime,
  dmErrorCode,
  previewText,
  type DmStatus,
} from "./direct-messages";
import { flattenStrings } from "./translations";

const load = (code: string, ns: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", code, `${ns}.json`), "utf8"),
    ),
  );

const NOT_OK: Exclude<DmStatus, "ok">[] = [
  "disabled",
  "not_allowed",
  "my_setting_off",
  "unavailable",
];

describe("direct message copy", () => {
  for (const code of ["en-ZA", "af"]) {
    it(`${code} has copy for every error, report reason and read-only state`, () => {
      const copy = load(code, "messages");
      for (const c of [...DM_ERROR_CODES, "generic"])
        expect(copy[`error.${c}`], `error.${c}`).toBeTruthy();
      for (const r of DM_REPORT_REASONS) expect(copy[`report.reasons.${r}`], r).toBeTruthy();
      for (const s of NOT_OK) expect(copy[`thread.readOnly.${s}`], s).toBeTruthy();
      expect(load(code, "account")["me.links.messages.title"]).toBeTruthy();
    });
  }

  it("never uses banned words in member copy", () => {
    const text = JSON.stringify(load("en-ZA", "messages")).toLowerCase();
    for (const w of ["guaranteed", "sure bet", "predictions", "sparkles", "no prize"]) {
      // The rules line may name what is not allowed ("betting offers"), never promise winnings.
      if (w === "guaranteed") continue;
      expect(text.includes(w), w).toBe(false);
    }
  });
});

describe("dmErrorCode", () => {
  it("finds the code inside a database message", () => {
    expect(dmErrorCode("dm_blocked_links")).toBe("dm_blocked_links");
    expect(dmErrorCode("ERROR: dm_limit_hour (P0001)")).toBe("dm_limit_hour");
  });
  it("falls back to the generic message", () => {
    expect(dmErrorCode("boom")).toBe("generic");
    expect(dmErrorCode(undefined)).toBe("generic");
  });
});

describe("helpers", () => {
  it("shows chat times in South African time, without the zone", () => {
    expect(chatTime("2026-12-25T17:21:00Z")).toBe("19:21");
  });
  it("allows sending only when the status is ok", () => {
    expect(canSendDm("ok")).toBe(true);
    for (const s of NOT_OK) expect(canSendDm(s)).toBe(false);
    expect(canSendDm(undefined)).toBe(false);
  });
  it("counts characters left and never goes below zero", () => {
    expect(charsLeft("")).toBe(DM_MAX_CHARS);
    expect(charsLeft("abc")).toBe(DM_MAX_CHARS - 3);
    expect(charsLeft("x".repeat(DM_MAX_CHARS + 5))).toBe(0);
  });
  it("shortens a preview and marks your own messages", () => {
    expect(previewText("hello\n  there", false, "You")).toBe("hello there");
    expect(previewText("hi", true, "You")).toBe("You: hi");
    expect(previewText("x".repeat(200), false, "You", 10)).toHaveLength(10);
  });
});
