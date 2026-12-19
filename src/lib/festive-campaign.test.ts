import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/leagues-data", () => ({ fetchMyLeagues: async () => [] }));

import {
  GIVEAWAY_RETAILERS,
  giveawayCopyArgs,
  giveawayVoucherList,
  isGiveawayRetailer,
} from "./festive-campaign";
import { flattenStrings } from "./translations";

const load = (code: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", code, "leagues.json"), "utf8"),
    ),
  );

const names: Record<string, string> = { ott: "OTT", takealot: "Takealot", mrd: "Mr D" };

describe("monthly giveaway vouchers", () => {
  it.each(["en-ZA", "af"])("has %s copy for every retailer", (code) => {
    const copy = load(code);
    for (const r of GIVEAWAY_RETAILERS) expect(copy[`giveaway.retailer.${r}`], r).toBeTruthy();
  });

  it("joins the retailers the winner can pick from", () => {
    const label = (r: string) => names[r]!;
    expect(giveawayVoucherList(["ott", "takealot", "mrd"], label, "en")).toBe(
      "OTT, Takealot or Mr D",
    );
    expect(giveawayVoucherList(["takealot", "mrd"], label, "af")).toBe("Takealot of Mr D");
    expect(giveawayVoucherList(["bogus", "mrd"], label, "en")).toBe("Mr D");
    expect(giveawayVoucherList(null, label, "en")).toBe("OTT, Takealot or Mr D");
  });

  it("gives the value and retailers for the copy", () => {
    const args = giveawayCopyArgs(
      { prize_value_cap_rand: 250, prize_options: ["ott", "takealot", "mrd"] },
      (k) => names[k.split(".").pop()!]!,
      "en",
    );
    expect(args.vouchers).toBe("OTT, Takealot or Mr D");
    expect(args.cap).toMatch(/250/);
  });

  it("only accepts known retailers", () => {
    expect(isGiveawayRetailer("mrd")).toBe(true);
    expect(isGiveawayRetailer("betway")).toBe(false);
  });
});
