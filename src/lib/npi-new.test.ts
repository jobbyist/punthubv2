import { describe, expect, it } from "vitest";

import { NPI_NEW_UNTIL, npiIsNew } from "./npi-new";

describe("NO PUNT INTENDED. New tag", () => {
  it("shows until Vol. 3 goes live on 31 Dec 2026 at 12:00 SAST, then retires", () => {
    expect(NPI_NEW_UNTIL).toBe(Date.parse("2026-12-31T10:00:00Z"));
    expect(npiIsNew(Date.parse("2026-12-31T09:59:59Z"))).toBe(true);
    expect(npiIsNew(Date.parse("2026-12-31T10:00:00Z"))).toBe(false);
  });
});
