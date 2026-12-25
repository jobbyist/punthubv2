import { describe, expect, it } from "vitest";

import { LIBRARY, coverLines } from "./library";
import { ambassadorEmail, retryMinutes } from "./messages";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const base = {
  name: "Test Person",
  data: {
    from: "2026-12-24",
    to: "2027-01-22",
    inviteCode: "P5QVUMR",
    google: true,
    voucher: 100,
    targets: { joins: 25, active: 15, privateMembers: 10, posts: 12 },
    code: "1234-5678",
    value: 100,
    retailer: "ott",
  },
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
  "festive_brief",
  "festive_voucher",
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
  it("writes the Festive League brief from the ambassador's own campaign", () => {
    const mail = ambassadorEmail({ ...base, event: "festive_brief" });
    for (const part of [
      "https://puntr.co.za/l/P5QVUMR",
      "24 December to 22 January",
      "25 people",
      "R100 OTT voucher",
      "up to R1 000",
    ])
      expect(mail?.text).toContain(part);
    expect(mail?.html.match(/newsroom\/sections\/ambassador-/g)).toHaveLength(3);
    expect(mail?.text).not.toMatch(/no prize/i);
    const open = ambassadorEmail({
      ...base,
      data: { ...base.data, voucher: 0 },
      event: "festive_brief",
    });
    expect(open?.text).toContain("email you the OTT voucher we promised");
    const none = ambassadorEmail({
      ...base,
      data: { ...base.data, voucher: null },
      event: "festive_brief",
    });
    expect(none?.text).not.toContain("voucher we promised");
    expect(ambassadorEmail({ ...base, data: {}, event: "festive_brief" })).toBeNull();
  });
  it("sends a voucher only with a code, and keeps the code out of the subject", () => {
    const mail = ambassadorEmail({ ...base, event: "festive_voucher" });
    expect(mail?.text).toContain("Your code: 1234-5678");
    expect(mail?.subject).not.toContain("1234");
    expect(ambassadorEmail({ ...base, data: {}, event: "festive_voucher" })).toBeNull();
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
