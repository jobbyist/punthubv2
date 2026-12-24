import { describe, expect, it } from "vitest";
import {
  PACKS,
  PAID_USES,
  PRO_MONTHLY_CREDITS,
  PRO_MONTHLY_PRICE,
  USD_ZAR,
  USD_ZAR_STRESS,
  minPackPrice,
  packEconomics,
  payfastFee,
  proWorstMargin,
  worstAiCostPerCredit,
} from "./economics";
import { PRO_CREDITS } from "./plan-catalog";

/** Floors the owner set: modest margins are fine, margins eaten by usage or fees are not. */
const PACK_MARGIN_FLOOR = 0.6; // after PayFast, VAT on fees, payout share and worst-case AI on every credit
const PRO_WORST_MARGIN_FLOOR = 0.4; // Pro payment, after fees, if the member spends every included credit

describe("PAYG packs", () => {
  for (const method of ["card", "eft"] as const) {
    for (const fx of [USD_ZAR, USD_ZAR_STRESS]) {
      it(`every pack keeps ${PACK_MARGIN_FLOOR * 100}% (${method}, R${fx}/USD, dearest model, all credits spent)`, () => {
        for (const pack of PACKS) {
          const e = packEconomics(pack, { method, fx });
          expect(
            e.margin,
            `${pack.name} margin ${(e.margin * 100).toFixed(1)}%`,
          ).toBeGreaterThanOrEqual(PACK_MARGIN_FLOOR);
        }
      });
    }
  }

  it("bigger packs never cost the member more per credit, and the cheapest pack still clears the floor price", () => {
    const per = PACKS.map((p) => p.price / p.credits);
    expect([...per].sort((a, b) => b - a)).toEqual(per);
    for (const p of PACKS)
      expect(p.price).toBeGreaterThanOrEqual(minPackPrice(p.credits, PACK_MARGIN_FLOOR));
  });

  it("fixed fees weigh most on the smallest pack", () => {
    const small = payfastFee(25, "card") / 25;
    const big = payfastFee(120, "card") / 120;
    expect(small).toBeGreaterThan(big);
  });

  it("AI cost per credit is small next to the credit price", () => {
    expect(worstAiCostPerCredit("gemini-3.5-flash")).toBeLessThan(0.2);
  });
});

describe("Puntr Pro", () => {
  it("still covers its costs when every included credit goes on the dearest feature at a weak rand", () => {
    expect(PRO_MONTHLY_CREDITS).toBe(PRO_CREDITS);
    expect(proWorstMargin()).toBeGreaterThanOrEqual(PRO_WORST_MARGIN_FLOOR);
  });

  it("costs less per credit than any pack, so moving up to Pro is always an honest saving", () => {
    const pro = PRO_MONTHLY_PRICE / PRO_MONTHLY_CREDITS;
    for (const p of PACKS) expect(pro).toBeLessThan(p.price / p.credits);
  });
});

describe("paid PUNT AI features", () => {
  it("each keeps the pack margin floor on the cheapest credit", () => {
    const pack = PACKS[PACKS.length - 1]!;
    const net = (pack.price - payfastFee(pack.price, "card")) / pack.credits;
    for (const [name, f] of Object.entries(PAID_USES)) {
      const cost = (f.usd * USD_ZAR_STRESS) / f.credits;
      expect((net - cost) / net, name).toBeGreaterThanOrEqual(PACK_MARGIN_FLOOR);
    }
  });
});
