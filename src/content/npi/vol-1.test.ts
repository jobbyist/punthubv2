import { describe, expect, it } from "vitest";

import { implied } from "@/lib/npi-issue";

import { VOL_1 } from "./vol-1";

const pct = (n: number) => n.toFixed(1);

describe("NO PUNT INTENDED. Vol. 1 numbers", () => {
  it("implied chances in the common-prices table", () => {
    for (const [price, chance] of [
      [1.25, "80.0"],
      [1.5, "66.7"],
      [2, "50.0"],
      [2.1, "47.6"],
      [3, "33.3"],
      [4, "25.0"],
      [10, "10.0"],
    ] as const)
      expect(pct(implied(price))).toBe(chance);
  });

  it("the worked 1X2 margin and fair prices", () => {
    const total = implied(2.1) + implied(3.3) + implied(3.6);
    expect(pct(total)).toBe("105.7");
    expect(pct(implied(3.3))).toBe("30.3");
    expect(pct(implied(3.6))).toBe("27.8");
    const k = total / 100;
    expect((implied(2.1) / k).toFixed(0)).toBe("45");
    expect((implied(3.3) / k).toFixed(0)).toBe("29");
    expect((implied(3.6) / k).toFixed(0)).toBe("26");
    expect((2.1 * k).toFixed(2)).toBe("2.22");
    expect((3.3 * k).toFixed(2)).toBe("3.49");
    expect((3.6 * k).toFixed(2)).toBe("3.81");
    // "about R94.60 is paid back for every R100"
    expect((100 / k).toFixed(1)).toBe("94.6");
    // two-way 1.90 / 1.90
    expect(pct(implied(1.9) * 2)).toBe("105.3");
  });

  it("accumulator figures", () => {
    expect((1.9 ** 3).toFixed(2)).toBe("6.86");
    expect(Math.round((1 - 1.9 ** 3 / 8) * 100)).toBe(14);
    expect((1.9 ** 5).toFixed(2)).toBe("24.76");
    expect(Math.round((1 - 1.9 ** 5 / 32) * 100)).toBe(23);
  });

  it("quiz answers", () => {
    const sum = implied(1.8) + implied(3.5) + implied(4.5);
    expect(pct(sum)).toBe("106.3");
    expect([pct(implied(1.8)), pct(implied(3.5)), pct(implied(4.5))]).toEqual([
      "55.6",
      "28.6",
      "22.2",
    ]);
  });
});
