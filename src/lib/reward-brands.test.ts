import { describe, expect, it } from "vitest";

import { brandOf, nextReward, tabOf, ticketsFor } from "./reward-brands";
import { REWARD_CATEGORIES } from "./rewards";
import type { CatalogueReward } from "./rewards-data";

const r = (code: string, category: string, points_cost: number): CatalogueReward =>
  ({
    id: code,
    code,
    title: code,
    category,
    points_cost,
    in_stock: true,
    available: true,
  }) as CatalogueReward;
const rows = [
  r("ott-r20", "ott_voucher", 4500),
  r("takealot-r100", "retail_voucher", 15000),
  r("takealot-r50", "retail_voucher", 7500),
  r("mrd-r50", "retail_voucher", 7500),
  r("credits-10", "credit_pack", 2250),
  r("credits-5", "credit_pack", 1500),
  r("pro-7d", "pro_pass", 5625),
  r("tickets-psl-2", "match_tickets", 45000),
];

describe("reward tickets", () => {
  it("puts every category under a tab", () => {
    for (const c of REWARD_CATEGORIES) expect(tabOf(c)).not.toBeNull();
    expect(tabOf(null)).toBeNull();
  });
  it("groups values under their brand, cheapest first", () => {
    const t = ticketsFor(rows, "vouchers");
    expect(t.map((x) => x.brand)).toEqual(["ott", "takealot", "mrd"]);
    expect(t[1]!.items.map((i) => i.points_cost)).toEqual([7500, 15000]);
    expect(ticketsFor(rows, "perks").map((x) => x.key)).toEqual(["credit_pack", "pro_pass"]);
    expect(brandOf("tickets-psl-2")).toBeNull();
  });
  it("names the next reward and counts the open ones", () => {
    expect(nextReward(rows, 1125)).toMatchObject({ open: 0, short: 375, share: 0.75 });
    expect(nextReward(rows, 5000)).toMatchObject({ open: 3, short: 625 });
    expect(nextReward(rows, 99999)).toMatchObject({ open: 8, next: null, share: 1 });
  });
});
