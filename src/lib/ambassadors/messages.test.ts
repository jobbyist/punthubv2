import { describe, expect, it } from "vitest";

import { LIBRARY, coverLines } from "./library";
import { ambassadorEmail, retryMinutes } from "./messages";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const base = {
  name: "Test Person",
  data: {},
  referralCode: "CODE1",
  discountCode: "SAVE25",
  trialStart: "2026-12-07",
  trialEnd: "2027-01-05",
};
const EVENTS = [
  "welcome",
  "referral_registered",
  "first_pro",
  "first_commission",
  "commission_approved",
  "payout",
  "weekly_summary",
  "trial_expiring",
  "milestone",
];

describe("ambassador messages", () => {
  it("renders every event with the helpline and partner contact, and no profit claims", () => {
    for (const event of EVENTS) {
      const mail = ambassadorEmail({ ...base, event });
      expect(mail?.text).toContain("0800 006 008");
      expect(mail?.text).toContain("partners@puntr.co.za");
      expect(mail?.text).not.toMatch(/guaranteed|win money|earn more/i);
    }
    expect(ambassadorEmail({ ...base, event: "nope" })).toBeNull();
  });
  it("backs off between retries", () => {
    expect([1, 2, 3, 9].map(retryMinutes)).toEqual([15, 60, 240, 1440]);
  });
});

describe("ambassador library", () => {
  it("lists exactly the bundled files", () => {
    expect(LIBRARY.map((i) => i.file).sort()).toEqual(
      readdirSync(join(__dirname, "library-files")).sort(),
    );
  });
  it("keeps cover text printable", () => {
    expect(coverLines({ ...base, name: "Zoë 👑" })[0]).toBe("Prepared for Zoë ");
  });
});
