import { describe, expect, it } from "vitest";

import { resultsGapMs, resultsPollingGapMs } from "./provider";

describe("PFIE result polling cadence", () => {
  it("slows unresolved settlement fixtures to 15 minutes beyond four hours", () => {
    const now = Date.parse("2026-12-01T12:00:00.000Z");
    const kickoff = now - 8 * 60 * 60_000;

    expect(resultsPollingGapMs(true, 8 * 60 * 60_000, [kickoff], now)).toBe(15 * 60_000);
  });

  it("keeps a batch with a fixture inside four hours on a five-minute cadence", () => {
    const now = Date.parse("2026-12-01T12:00:00.000Z");
    const old = now - 20 * 60 * 60_000;
    const fresh = now - 2 * 60 * 60_000;

    expect(resultsPollingGapMs(true, 20 * 60 * 60_000, [old, fresh], now)).toBe(5 * 60_000);
  });

  it("checks matches more than a day old hourly", () => {
    const now = Date.parse("2026-12-05T12:00:00.000Z");
    expect(resultsPollingGapMs(true, 48 * 60 * 60_000, [now - 48 * 60 * 60_000], now)).toBe(
      60 * 60_000,
    );
  });

  it("retains the lower-cost age-based cadence for non-priority results", () => {
    expect(resultsPollingGapMs(false, 5 * 60 * 60_000)).toBe(15 * 60_000);
    expect(resultsPollingGapMs(false, 13 * 60 * 60_000)).toBe(60 * 60_000);
    expect(resultsGapMs(90 * 60_000)).toBe(5 * 60_000);
  });
});
