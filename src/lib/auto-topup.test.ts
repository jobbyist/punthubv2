import { describe, expect, it } from "vitest";

import en from "@/locales/en-ZA/wallet.json";
import af from "@/locales/af/wallet.json";
import { PACKS } from "@/lib/economics";
import { AUTO_TOPUP_CAPS_RAND, AUTO_TOPUP_PACKS, AUTO_TOPUP_PAUSE_REASONS } from "@/lib/auto-topup";
import { buildTopupSetupCheckout, chargeAdhoc, pfApiSignature } from "@/lib/payfast.server";

const cfg = { merchantId: "10000100", merchantKey: "k", passphrase: "p", sandbox: true };

describe("auto top-up", () => {
  it("offers only packs that exist, and every cap covers the smallest pack", () => {
    for (const p of AUTO_TOPUP_PACKS) expect(PACKS.some((x) => x.name === p)).toBe(true);
    expect(Math.min(...AUTO_TOPUP_CAPS_RAND)).toBeGreaterThanOrEqual(
      Math.min(...PACKS.map((p) => p.price)),
    );
  });

  it("has copy for every pause reason in both languages", () => {
    for (const r of AUTO_TOPUP_PAUSE_REASONS) {
      expect((en.autoTopup.pause as Record<string, string>)[r]).toBeTruthy();
      expect((af.autoTopup.pause as Record<string, string>)[r]).toBeTruthy();
    }
  });

  it("tokenises the card at set-up with no personal data", () => {
    const c = buildTopupSetupCheckout(cfg, {
      orderId: "o1",
      pack: { name: "starter", price: 25, credits: 25 },
      siteUrl: "https://puntr.co.za",
    });
    const f = Object.fromEntries(c.fields);
    expect(f["subscription_type"]).toBe("2");
    expect(f["custom_str1"]).toBe("topup");
    expect(f["amount"]).toBe("25.00");
    expect(Object.keys(f).some((k) => /email|name_first|name_last|cell/.test(k))).toBe(false);
  });

  it("charges ad hoc in cents with a signed request", async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const fetcher = (async (url: string, init: RequestInit) => {
      seen = { url, init };
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;
    const now = new Date("2026-12-11T12:00:00Z");
    const ok = await chargeAdhoc(
      cfg,
      { token: "tok", amountCents: 2500, orderId: "o1", itemName: "Puntr credits: 25" },
      fetcher,
      now,
    );
    expect(ok).toBe(true);
    expect(seen!.url).toContain("/subscriptions/tok/adhoc?testing=true");
    const body = JSON.parse(String(seen!.init.body));
    expect(body.amount).toBe("2500");
    const headers = seen!.init.headers as Record<string, string>;
    expect(headers["signature"]).toBe(
      pfApiSignature(
        { "merchant-id": "10000100", version: "v1", timestamp: "2026-12-11T12:00:00", ...body },
        "p",
      ),
    );
  });
});
