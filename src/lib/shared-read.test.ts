import { afterEach, describe, expect, it, vi } from "vitest";

import { forgetReads, sharedRead } from "./shared-read";

function later<T>() {
  let give: (value: T) => void = () => undefined;
  let fail: (error: Error) => void = () => undefined;
  const promise = new Promise<T>((resolve, reject) => {
    give = resolve;
    fail = reject;
  });
  return { promise, give, fail };
}

describe("sharedRead", () => {
  afterEach(() => forgetReads());

  it("sends one request while the first is still waiting, and asks again afterwards", async () => {
    const first = later<number>();
    const read = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValueOnce(2);
    const a = sharedRead("follows:a", read, true);
    const b = sharedRead("follows:a", read, true);
    expect(read).toHaveBeenCalledTimes(1);
    first.give(1);
    expect(await Promise.all([a, b])).toEqual([1, 1]);
    expect(await sharedRead("follows:a", read, true)).toBe(2);
  });

  it("never gives one member another member's answer", async () => {
    const a = sharedRead("follows:a", () => Promise.resolve("a"), true);
    const b = sharedRead("follows:b", () => Promise.resolve("b"), true);
    expect(await Promise.all([a, b])).toEqual(["a", "b"]);
  });

  it("never shares on the server", async () => {
    const read = vi.fn().mockResolvedValue(1);
    await Promise.all([sharedRead("k", read, false), sharedRead("k", read, false)]);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("asks again after a change, even while an older read is waiting", async () => {
    const old = later<string>();
    const read = vi.fn().mockReturnValueOnce(old.promise).mockResolvedValueOnce("new");
    const before = sharedRead("points:a", read, true);
    forgetReads("points:");
    const after = sharedRead("points:a", read, true);
    old.give("old");
    expect(await after).toBe("new");
    expect(await before).toBe("old");
  });

  it("does not keep a failure", async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce("ok");
    await expect(sharedRead("x", read, true)).rejects.toThrow("down");
    expect(await sharedRead("x", read, true)).toBe("ok");
  });
});
