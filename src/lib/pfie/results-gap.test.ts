import { describe, expect, it } from "vitest";

import { resultsGapMs, resultsPollingGapMs, selectTargetedResultBatch } from "./provider";

describe("settlement-aware result polling", () => {
  it("keeps fresh priority results on a five-minute cadence, then backs off after four hours", () => {
    const now = 1_000_000_000;
    expect(resultsPollingGapMs(true, 12 * 60 * 60_000, [now - 105 * 60_000], now)).toBe(5 * 60_000);
    expect(resultsPollingGapMs(true, 12 * 60 * 60_000, [now - 300 * 60_000], now)).toBe(
      15 * 60_000,
    );
    expect(resultsPollingGapMs(true, 12 * 60 * 60_000, [now - 12 * 60 * 60_000], now)).toBe(
      15 * 60_000,
    );
  });

  it("retains the slower lookback-based backoff for non-priority reconciliation", () => {
    expect(resultsPollingGapMs(false, 12 * 60 * 60_000)).toBe(60 * 60_000);
    expect(resultsPollingGapMs(false, 105 * 60_000)).toBe(5 * 60_000);
  });

  it("checks every five minutes during the expected full-time settlement window", () => {
    expect(resultsGapMs(105 * 60_000)).toBe(5 * 60_000);
    expect(resultsGapMs(164 * 60_000)).toBe(5 * 60_000);
  });

  it("keeps five-minute checks active through the first four hours after kick-off", () => {
    expect(resultsGapMs(239 * 60_000)).toBe(5 * 60_000);
  });

  it("backs off to fifteen minutes for older unresolved matches", () => {
    expect(resultsGapMs(240 * 60_000)).toBe(15 * 60_000);
    expect(resultsGapMs(719 * 60_000)).toBe(15 * 60_000);
  });

  it("keeps stale unresolved fixtures in a bounded hourly retry cycle", () => {
    expect(resultsGapMs(720 * 60_000)).toBe(60 * 60_000);
    expect(resultsGapMs(24 * 60 * 60_000)).toBe(60 * 60_000);
  });
});

describe("priority result search rotation", () => {
  it("covers twelve active fixtures in three five-minute batches", () => {
    const fixtures = Array.from({ length: 12 }, (_, index) => index);
    const first = selectTargetedResultBatch(fixtures, 0);
    const second = selectTargetedResultBatch(fixtures, 5 * 60_000);
    const third = selectTargetedResultBatch(fixtures, 10 * 60_000);

    expect(first).toEqual([0, 1, 2, 3]);
    expect(second).toEqual([4, 5, 6, 7]);
    expect(third).toEqual([8, 9, 10, 11]);
    expect(new Set([...first, ...second, ...third]).size).toBe(12);
  });
});
