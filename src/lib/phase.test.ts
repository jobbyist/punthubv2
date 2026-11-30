import { describe, expect, it } from "vitest";

import { phaseAt } from "./phase";

const at = (iso: string) => Date.parse(iso);

describe("phaseAt", () => {
  it("is pre-launch until midnight SAST on 1 Dec 2026", () => {
    expect(phaseAt(at("2026-11-30T21:59:59Z")).launched).toBe(false);
    expect(phaseAt(at("2026-11-30T22:00:00Z")).launched).toBe(true);
  });
  it("opens Pro, Wallet and AI on 14 Dec 00:00 SAST", () => {
    expect(phaseAt(at("2026-12-13T21:59:59Z")).paidLive).toBe(false);
    expect(phaseAt(at("2026-12-13T22:00:00Z")).paidLive).toBe(true);
  });
  it("closes the giveaway at 23:59:59 SAST on 14 Dec", () => {
    expect(phaseAt(at("2026-12-14T21:59:59Z")).giveawayOpen).toBe(true);
    expect(phaseAt(at("2026-12-14T22:00:00Z")).giveawayOpen).toBe(false);
  });
  it("keeps the Annual Pass open until the end of 31 Dec SAST", () => {
    expect(phaseAt(at("2026-12-31T21:59:59Z")).annualPassOpen).toBe(true);
    expect(phaseAt(at("2026-12-31T22:00:00Z")).annualPassOpen).toBe(false);
  });
});
