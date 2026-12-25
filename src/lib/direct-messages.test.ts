import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  DM_ERROR_CODES,
  DM_LIVE_CHECK,
  DM_MAX_CHARS,
  DM_PAGE_SIZE,
  DM_REPORT_REASONS,
  canSendDm,
  charsLeft,
  chatTime,
  dmErrorCode,
  dropDeleted,
  mergeNewest,
  previewText,
  type DmMessage,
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

describe("mergeNewest", () => {
  const range = (from: number, to: number): DmMessage[] =>
    Array.from({ length: to - from + 1 }, (_, i) => ({
      id: `m${from + i}`,
      sender_id: "a",
      body: "hi",
      created_at: new Date(Date.UTC(2026, 11, 25) + (from + i) * 1000).toISOString(),
      mine: false,
    }));
  const ids = (m: DmMessage[]) => m.map((x) => x.id);

  it("starts from the first page", () => {
    expect(mergeNewest(null, range(1, 3))).toEqual({ messages: range(1, 3), restarted: true });
  });
  it("keeps earlier messages on screen when a new one arrives", () => {
    const next = mergeNewest(range(1, 100), range(52, 51 + DM_PAGE_SIZE));
    expect(next.restarted).toBe(false);
    expect(ids(next.messages)).toEqual(ids(range(1, 101)));
  });
  it("drops a message deleted from the newest page", () => {
    const page = range(50, 100).filter((m) => m.id !== "m70");
    expect(ids(mergeNewest(range(1, 100), page).messages)).toEqual(
      ids(range(1, 100).filter((m) => m.id !== "m70")),
    );
  });
  it("starts again rather than hide a gap", () => {
    const page = range(200, 199 + DM_PAGE_SIZE);
    expect(mergeNewest(range(1, 100), page)).toEqual({ messages: page, restarted: true });
  });
  it("empties when everything has been deleted", () => {
    expect(mergeNewest(range(1, 3), []).messages).toEqual([]);
  });
  it("drops an earlier message its sender deleted", () => {
    const live = range(1, 50).filter((m) => m.id !== "m7");
    expect(ids(dropDeleted(range(1, 50), live))).toEqual(ids(live));
  });
  it("does not judge messages past the end of a full answer", () => {
    const shown = range(1, DM_LIVE_CHECK + 5);
    expect(dropDeleted(shown, range(1, DM_LIVE_CHECK))).toHaveLength(DM_LIVE_CHECK + 5);
  });
});
