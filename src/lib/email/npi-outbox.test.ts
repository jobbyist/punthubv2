import { describe, expect, it } from "vitest";

import { npiWaitlistLayout, outboxEmail } from "./outbox";

describe("NO PUNT INTENDED. waiting-list email", () => {
  it("links to the issue and explains why it was sent", () => {
    const l = npiWaitlistLayout("npi-waitlist:vol-1-odds-decoded");
    expect(l?.cta.url).toBe("https://puntr.co.za/no-punt-intended/vol-1-odds-decoded");
    expect(l?.reason).toContain("waiting list");
    const { html } = outboxEmail(
      "NO PUNT INTENDED. Vol. 1 is out",
      "Hello.\n\n![Cover](/npi/vol-1-share.png)",
      l!,
    );
    expect(html).toContain("https://puntr.co.za/npi/vol-1-share.png");
    expect(html).toContain("waiting list");
  });
  it("accepts a per-address suffix, since event keys are unique", () => {
    const l = npiWaitlistLayout(
      "npi-waitlist:vol-1-odds-decoded:3f2a9c1e-0b7d-4c1e-9a55-1f0e2d3c4b5a",
    );
    expect(l?.cta.url).toBe("https://puntr.co.za/no-punt-intended/vol-1-odds-decoded");
  });
  it("ignores other keys and unsafe slugs", () => {
    expect(npiWaitlistLayout("personalized:abc")).toBeNull();
    expect(npiWaitlistLayout("npi-waitlist:../admin")).toBeNull();
    expect(npiWaitlistLayout(null)).toBeNull();
    expect(npiWaitlistLayout("npi-waitlist:vol-1:x/y")).toBeNull();
  });
});
