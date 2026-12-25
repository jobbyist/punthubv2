import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  countVisit,
  EMPTY_NPI_STATE,
  NPI_MIN_VISITS,
  NPI_PILLARS,
  NPI_QUIET_MS,
  NPI_VISIT_GAP_MS,
  NPI_VOL1_AT,
  npiDue,
  parseNpiState,
} from "@/lib/npi";

const now = Date.parse("2026-12-06T10:00:00+02:00");

const regular = { ...EMPTY_NPI_STATE, visits: NPI_MIN_VISITS };

describe("NPI pop-up", () => {
  it("waits for a member who keeps coming back", () => {
    expect(npiDue(EMPTY_NPI_STATE, now, "/newsroom", false)).toBe(false);
    const once = countVisit(EMPTY_NPI_STATE, now);
    expect(countVisit(once, now + 1000).visits).toBe(1);
    expect(countVisit(once, now + NPI_VISIT_GAP_MS).visits).toBe(2);
  });

  it("opens on content pages until Vol. 1", () => {
    expect(npiDue(regular, now, "/newsroom", false)).toBe(true);
    expect(npiDue(regular, NPI_VOL1_AT, "/newsroom", false)).toBe(false);
  });

  it("stays away from sign-up, payment and tool screens", () => {
    expect(npiDue(regular, now, "/wallet", true)).toBe(false);
    expect(npiDue(regular, now, "/punt-ai", false)).toBe(false);
  });

  it("respects sign-up, the quiet period and the cap", () => {
    expect(npiDue({ ...regular, shows: 0, lastAt: 0, joined: true }, now, "/", false)).toBe(false);
    expect(
      npiDue({ ...regular, shows: 1, lastAt: now - 1000, joined: false }, now, "/", false),
    ).toBe(false);
    expect(
      npiDue({ ...regular, shows: 1, lastAt: now - NPI_QUIET_MS, joined: false }, now, "/", false),
    ).toBe(true);
    expect(npiDue({ ...regular, shows: 3, lastAt: 0, joined: false }, now, "/", false)).toBe(false);
  });

  it("reads damaged storage as empty", () => {
    expect(parseNpiState("nope")).toEqual(EMPTY_NPI_STATE);
  });
});

describe("landing page pillars", () => {
  it("has copy in both languages for every pillar", () => {
    for (const loc of ["en-ZA", "af"]) {
      const d = JSON.parse(
        readFileSync(`${import.meta.dirname}/../locales/${loc}/common.json`, "utf8"),
      ) as { npi: { page: { pillars: Record<string, { title: string; body: string }> } } };
      for (const key of NPI_PILLARS) {
        expect(d.npi.page.pillars[key]?.title).toBeTruthy();
        expect(d.npi.page.pillars[key]?.body).toBeTruthy();
      }
    }
  });
});
