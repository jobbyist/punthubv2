import { describe, expect, it, vi } from "vitest";

import { settleWithin } from "./boot";

describe("settleWithin", () => {
  it("passes through a value that arrives in time", async () => {
    const r = await settleWithin(Promise.resolve(7), 50, 0);
    expect(r).toEqual({ value: 7, timedOut: false, failed: false });
  });

  it("falls back when the promise never settles", async () => {
    vi.useFakeTimers();
    const pending = settleWithin(new Promise<number>(() => {}), 4000, -1);
    await vi.advanceTimersByTimeAsync(4000);
    await expect(pending).resolves.toEqual({ value: -1, timedOut: true, failed: false });
    vi.useRealTimers();
  });

  it("falls back, without rejecting, when the promise rejects", async () => {
    const r = await settleWithin(Promise.reject(new Error("locked")), 50, null);
    expect(r).toEqual({ value: null, timedOut: false, failed: true });
  });
});
