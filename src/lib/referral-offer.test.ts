import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  REFERRAL_OFFER_VOUCHERS,
  isReferralOfferVoucher,
  offerInviteUrl,
  offerShareText,
} from "./referral-offer";
import { flattenStrings } from "./translations";

const load = (code: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", code, "leagues.json"), "utf8"),
    ),
  );

describe("referral offer", () => {
  it.each(["en-ZA", "af"])("has %s copy for every voucher brand", (code) => {
    const copy = load(code);
    for (const v of REFERRAL_OFFER_VOUCHERS) expect(copy[`offer.voucher.${v}`], v).toBeTruthy();
  });

  it("builds the personal Festive League link with the member's referral code", () => {
    expect(offerInviteUrl("ZN4R6ZF", "268eccb2")).toBe(
      "https://puntr.co.za/l/ZN4R6ZF?ref=268eccb2",
    );
    expect(offerInviteUrl("ZN4R6ZF", null)).toBe("https://puntr.co.za/l/ZN4R6ZF");
  });

  it("shares only the league and the link", () => {
    const text = offerShareText("https://puntr.co.za/l/ZN4R6ZF?ref=abc12345");
    expect(text).toContain("18+");
    expect(text).toContain("https://puntr.co.za/l/ZN4R6ZF?ref=abc12345");
  });

  it("accepts only the listed brands", () => {
    expect(isReferralOfferVoucher("takealot")).toBe(true);
    expect(isReferralOfferVoucher("cash")).toBe(false);
  });
});
