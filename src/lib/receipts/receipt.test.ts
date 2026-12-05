import { describe, expect, it } from "vitest";

import pricing from "@/locales/en-ZA/pricing.json";
import wallet from "@/locales/en-ZA/wallet.json";
import { PACKS } from "@/lib/economics";
import { money } from "@/lib/format";
import { receiptEmail, receiptPdf } from "./receipt";

const receipt = {
  receiptNo: "PR-001001",
  item: "Starter Pack (25 credits)",
  amountCents: 2500,
  providerRef: "123456",
  paidAt: "2026-12-04T19:16:30Z",
  buyer: "@thandi 🎉",
};

describe("receipts", () => {
  it("builds a PDF even with characters the font cannot draw", async () => {
    const pdf = await receiptPdf(receipt);
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
  });

  it("states the amount, the number and that it is not a tax invoice", () => {
    const email = receiptEmail(receipt);
    expect(email.subject).toContain("PR-001001");
    expect(email.text).toContain(money(25));
    expect(email.text).toContain("Not a tax invoice");
    expect(email.html).toContain("0800 006 008");
  });

  it("names every credit pack in the wallet and pricing copy", () => {
    for (const p of PACKS) {
      expect(wallet.packs[p.name]).toContain("{{count}} credits");
      expect(pricing.payg.pack[p.name]).toBeTruthy();
    }
  });
});
