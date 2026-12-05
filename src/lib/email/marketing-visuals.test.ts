import { describe, expect, it } from "vitest";

import { outboxEmail } from "./outbox";
import { heroFor, partnerForEmail, type EmailPartner } from "./marketing-visuals";

const partner: EmailPartner = {
  slug: "x",
  name: "Example",
  status: "live",
  url: "https://example.com",
  copy: "Approved copy.",
};
const adult = { is18: true, restricted: false, isPro: false };

describe("marketing email visuals", () => {
  it("shows graphics in marketing email only", () => {
    const marketing = outboxEmail("S", "Body", { unsubscribeUrl: "https://puntr.co.za/u" });
    expect(marketing.html).toContain("/email/hero-brand.png");
    expect(outboxEmail("S", "Body").html).not.toContain("/email/hero-");
  });
  it("chooses a banner from the link", () => {
    expect(heroFor("https://puntr.co.za/predictions?x=1")).toBe("matchday");
    expect(heroFor("https://puntr.co.za/tools")).toBe("tools");
  });
  it("allows a partner only when live, consented and the member is eligible", () => {
    expect(partnerForEmail([partner], adult)).toBeNull();
    expect(partnerForEmail([partner], adult, ["x"])).toBe(partner);
    expect(partnerForEmail([{ ...partner, status: "approved" }], adult, ["x"])).toBeNull();
    expect(partnerForEmail([partner], { ...adult, restricted: true }, ["x"])).toBeNull();
    expect(partnerForEmail([partner], { ...adult, is18: false }, ["x"])).toBeNull();
  });
});
