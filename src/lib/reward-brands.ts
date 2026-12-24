import type { CatalogueReward } from "@/lib/rewards-data";

/**
 * Voucher brands, matched by the reward code ("takealot-r50"). Logos are the owners' trademarks, supplied by the owner
 * and shown only to say which voucher this is (see `rewards:trademarks`).
 */
export const REWARD_BRANDS = {
  ott: {
    name: "OTT Voucher",
    logo: "/rewards/brands/ott.webp",
    w: 405,
    h: 85,
    look: "bg-[#eef7e6]",
  },
  takealot: {
    name: "Takealot",
    logo: "/rewards/brands/takealot.webp",
    w: 480,
    h: 98,
    look: "bg-[#eaf4fb]",
  },
  mrd: { name: "Mr D", logo: "/rewards/brands/mr-d.webp", w: 200, h: 200, look: "bg-[#d9eef7]" },
} as const;
export type RewardBrand = keyof typeof REWARD_BRANDS;

export const REWARD_TABS = ["vouchers", "perks", "matchday"] as const;
export type RewardTab = (typeof REWARD_TABS)[number];

export function brandOf(code: string): RewardBrand | null {
  const key = code.split("-")[0] ?? "";
  return key in REWARD_BRANDS ? (key as RewardBrand) : null;
}

export function tabOf(category: string | null): RewardTab | null {
  if (category === "ott_voucher" || category === "retail_voucher") return "vouchers";
  if (category === "credit_pack" || category === "pro_pass" || category === "puntr_merch")
    return "perks";
  return category === "match_tickets" || category === "sports_merch" ? "matchday" : null;
}

export type RewardTicket = { key: string; brand: RewardBrand | null; items: CatalogueReward[] };

/**
 * One ticket per voucher brand (its values become buttons on it) and per credit or Pro pack; everything else is its
 * own ticket. Cheapest first.
 */
export function ticketsFor(rows: readonly CatalogueReward[], tab: RewardTab): RewardTicket[] {
  const map = new Map<string, RewardTicket>();
  for (const r of rows) {
    if (tabOf(r.category) !== tab) continue;
    const brand = brandOf(r.code);
    const grouped =
      brand ?? (r.category === "credit_pack" || r.category === "pro_pass" ? r.category : r.code);
    const ticket = map.get(grouped) ?? { key: grouped, brand, items: [] };
    ticket.items.push(r);
    map.set(grouped, ticket);
  }
  const all = [...map.values()];
  for (const t of all) t.items.sort((a, b) => a.points_cost - b.points_cost);
  return all.sort((a, b) => a.items[0]!.points_cost - b.items[0]!.points_cost);
}

/** What to say at the top: the cheapest reward still out of reach, or how many are open already. */
export function nextReward(
  rows: readonly CatalogueReward[],
  balance: number,
): { open: number; next: CatalogueReward | null; short: number; share: number } {
  const usable = rows.filter((r) => r.in_stock && r.available);
  const open = usable.filter((r) => r.points_cost <= balance).length;
  const next =
    usable
      .filter((r) => r.points_cost > balance)
      .sort((a, b) => a.points_cost - b.points_cost)[0] ?? null;
  return {
    open,
    next,
    short: next ? next.points_cost - balance : 0,
    share: next ? Math.max(0, Math.min(1, balance / next.points_cost)) : 1,
  };
}
