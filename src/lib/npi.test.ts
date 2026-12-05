import { describe, expect, it } from "vitest";

import { EMPTY_NPI_STATE, NPI_QUIET_MS, NPI_VOL1_AT, npiDue, parseNpiState } from "@/lib/npi";

const now = Date.parse("2026-12-06T10:00:00+02:00");

describe("NPI pop-up", () => {
  it("opens on content pages until Vol. 1", () => {
    expect(npiDue(EMPTY_NPI_STATE, now, "/newsroom", false)).toBe(true);
    expect(npiDue(EMPTY_NPI_STATE, NPI_VOL1_AT, "/newsroom", false)).toBe(false);
  });

  it("stays away from sign-up, payment and tool screens", () => {
    expect(npiDue(EMPTY_NPI_STATE, now, "/wallet", true)).toBe(false);
    expect(npiDue(EMPTY_NPI_STATE, now, "/punt-ai", false)).toBe(false);
  });

  it("respects sign-up, the quiet period and the cap", () => {
    expect(npiDue({ shows: 0, lastAt: 0, joined: true }, now, "/", false)).toBe(false);
    expect(npiDue({ shows: 1, lastAt: now - 1000, joined: false }, now, "/", false)).toBe(false);
    expect(npiDue({ shows: 1, lastAt: now - NPI_QUIET_MS, joined: false }, now, "/", false)).toBe(
      true,
    );
    expect(npiDue({ shows: 3, lastAt: 0, joined: false }, now, "/", false)).toBe(false);
  });

  it("reads damaged storage as empty", () => {
    expect(parseNpiState("nope")).toEqual(EMPTY_NPI_STATE);
  });
});
