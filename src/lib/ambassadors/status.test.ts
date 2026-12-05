import { describe, expect, it } from "vitest";

import { onboardingStatus, toCsv } from "./status";

const base = {
  status: "invited",
  user_id: "u",
  referral_code: "A",
  discount_code: "B",
  trial_started_at: "2026-12-07",
  trial_ends_at: "2027-01-05",
  onboarding_completed_at: null,
  under_review: false,
};

describe("ambassador onboarding status", () => {
  it("derives each stage without changing the stored status", () => {
    const at = (patch: object, today = "2026-12-08") =>
      onboardingStatus({ ...base, ...patch }, today);
    expect(at({ user_id: null })).toBe("Awaiting Credentials");
    expect(at({ trial_started_at: null })).toBe("Approved");
    expect(at({})).toBe("Awaiting Onboarding");
    expect(at({ onboarding_completed_at: "x" }, "2026-12-05")).toBe("Onboarding Complete");
    expect(at({ onboarding_completed_at: "x", status: "trial" })).toBe("Active");
    expect(at({ status: "trial" }, "2027-02-01")).toBe("Expired");
    expect(at({ status: "paused" })).toBe("Suspended");
    expect(at({ under_review: true })).toBe("Under Review");
  });
  it("neutralises spreadsheet formulas but keeps negative numbers", () => {
    expect(toCsv([{ a: "=1+1", b: -5 }])).toBe('"a","b"\r\n"\'=1+1","-5"');
  });
});
