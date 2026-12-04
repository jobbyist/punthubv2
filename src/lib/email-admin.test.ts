import { describe, expect, it } from "vitest";

import { parseCampaignInput, parseTemplateInput } from "./email-admin";
import { applyOverride, toBrevo } from "./email/registry";

const campaign = {
  name: "Release",
  kind: "service",
  audience: "all",
  provider: "resend",
  subject: "New on Puntr",
  content: "Credits are open.",
};

describe("campaign input", () => {
  it("makes in-app links absolute and needs a complete button", () => {
    expect(parseCampaignInput({ ...campaign, ctaLabel: "Open", ctaUrl: "/pricing" }).ctaUrl).toBe(
      "https://puntr.co.za/pricing",
    );
    expect(() => parseCampaignInput({ ...campaign, ctaUrl: "/pricing" })).toThrow();
    expect(() => parseCampaignInput({ ...campaign, provider: "other" })).toThrow();
  });
  it("refuses unknown email keys", () => {
    expect(() => parseTemplateInput({ key: "nope", provider: "resend" })).toThrow();
  });
});

describe("email overrides", () => {
  const payload = {
    to: ["a@b.co"],
    subject: "[TEST] Hello",
    html: "<h1 x>Old</h1><p>Code 1</p>",
    text: "Code 1",
  };
  it("rewords without losing generated content, and escapes", () => {
    const out = applyOverride(payload, {
      subject: "Now: {{subject}}",
      heading: "<b>",
      body: "Note",
    });
    expect(out["subject"]).toBe("[TEST] Now: Hello");
    expect(out["html"]).toContain("<h1 x>&lt;b&gt;</h1><p");
    expect(out["html"]).toContain("Code 1");
    expect(out["text"]).toBe("Note\n\nCode 1");
  });
  it("shapes a Brevo send", () => {
    expect(toBrevo({ ...payload, reply_to: "r@b.co" }, "Puntr <s@puntr.co.za>")).toMatchObject({
      sender: { name: "Puntr", email: "s@puntr.co.za" },
      to: [{ email: "a@b.co" }],
      replyTo: { email: "r@b.co" },
    });
  });
});
