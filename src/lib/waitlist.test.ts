import { describe, expect, it } from "vitest";

import { planInvites, unsubscribeToken, unsubscribeUrl, verifyUnsubscribeToken } from "./waitlist";

describe("planInvites", () => {
  it("dedupes by lower-case email and drops invalid addresses", () => {
    const plan = planInvites({
      waitlist: ["A@Example.com", "a@example.com ", "b@example.com", "not-an-email", ""],
      alreadyInvited: [],
      unsubscribed: [],
      privacyRequests: [],
    });
    expect(plan.recipients).toEqual(["a@example.com", "b@example.com"]);
    expect(plan.skipped).toMatchObject({ duplicate: 1, invalid: 2 });
  });
  it("skips people already emailed, unsubscribed, or with any privacy request", () => {
    const plan = planInvites({
      waitlist: ["done@example.com", "gone@example.com", "asked@example.com", "ok@example.com"],
      alreadyInvited: ["DONE@example.com"],
      unsubscribed: ["gone@example.com"],
      privacyRequests: ["Asked@Example.com"],
    });
    expect(plan.recipients).toEqual(["ok@example.com"]);
    expect(plan.skipped).toMatchObject({ already_invited: 1, unsubscribed: 1, privacy_request: 1 });
  });
  it("is empty for an empty waitlist", () => {
    expect(
      planInvites({ waitlist: [], alreadyInvited: [], unsubscribed: [], privacyRequests: [] })
        .recipients,
    ).toEqual([]);
  });
});

describe("unsubscribe tokens", () => {
  const secret = "test-secret";
  it("verify for the right email, regardless of case", () => {
    const t = unsubscribeToken("Person@Example.com", secret);
    expect(verifyUnsubscribeToken("person@example.com", t, secret)).toBe(true);
  });
  it("fail for another email, another secret, or a malformed token", () => {
    const t = unsubscribeToken("a@example.com", secret);
    expect(verifyUnsubscribeToken("b@example.com", t, secret)).toBe(false);
    expect(verifyUnsubscribeToken("a@example.com", t, "other")).toBe(false);
    expect(verifyUnsubscribeToken("a@example.com", "abc", secret)).toBe(false);
    expect(verifyUnsubscribeToken("a@example.com", t, "")).toBe(false);
  });
  it("builds a link that carries the lower-case email and its token", () => {
    const url = new URL(unsubscribeUrl("A+x@Example.com", secret));
    expect(url.origin + url.pathname).toBe("https://puntr.co.za/unsubscribe");
    expect(url.searchParams.get("e")).toBe("a+x@example.com");
    expect(verifyUnsubscribeToken("a+x@example.com", url.searchParams.get("t")!, secret)).toBe(
      true,
    );
  });
});
