import { describe, expect, it } from "vitest";

import { signupSchema } from "@/lib/accounts.logic";
import {
  attributionPayload,
  deviceFrom,
  nextJourney,
  touchFromUrl,
} from "@/lib/signup-attribution";
import { shortLinkTarget } from "@/lib/short-link";

const t0 = new Date("2026-12-18T08:00:00Z");

describe("touchFromUrl", () => {
  it("keeps only public ad tags, the short code and the path", () => {
    const { touch, signal } = touchFromUrl(
      "?utm_source=Meta&utm_medium=paid_social&utm_campaign=derby_wk&utm_content=c1&lc=ab12cd3&email=a@b.co&utm_term=bad%20tag",
      "/pricing",
      t0,
    );
    expect(signal).toBe(true);
    expect(touch).toMatchObject({
      utm_source: "meta",
      utm_medium: "paid_social",
      utm_campaign: "derby_wk",
      utm_content: "c1",
      lc: "ab12cd3",
      landing: "/pricing",
    });
    expect(touch.utm_term).toBeUndefined();
    expect(JSON.stringify(touch)).not.toContain("a@b.co");
  });
  it("records a league invite without keeping the code in the landing path", () => {
    const { touch, signal } = touchFromUrl("", "/l/zn4r6zf", t0);
    expect(signal).toBe(true);
    expect(touch.league).toBe("ZN4R6ZF");
    expect(touch.landing).toBe("/l");
  });
  it("treats a plain visit as no signal", () => {
    expect(touchFromUrl("", "/", t0).signal).toBe(false);
    expect(touchFromUrl("?foo=bar", "/predictions", t0).signal).toBe(false);
  });
});

describe("nextJourney", () => {
  it("keeps the first touch and moves the last touch only on a campaign signal", () => {
    const a = nextJourney(null, touchFromUrl("?utm_source=tiktok&utm_campaign=a", "/", t0), t0);
    const plain = nextJourney(a, touchFromUrl("", "/pricing", t0), t0);
    expect(plain.last.utm_campaign).toBe("a");
    const b = nextJourney(plain, touchFromUrl("?utm_source=whatsapp&utm_campaign=b", "/", t0), t0);
    expect([b.first.utm_campaign, b.last.utm_campaign]).toEqual(["a", "b"]);
  });
  it("starts again when the stored first touch is older than 90 days", () => {
    const a = nextJourney(null, touchFromUrl("?utm_source=x", "/", t0), t0);
    const later = new Date("2027-04-01T00:00:00Z");
    const b = nextJourney(a, touchFromUrl("", "/", later), later);
    expect(b.first.utm_source).toBeUndefined();
  });
  it("records a direct first touch when there are no tags", () => {
    const a = nextJourney(null, touchFromUrl("", "/", t0), t0);
    expect(a.first.landing).toBe("/");
  });
});

describe("device and payload", () => {
  it("classifies devices", () => {
    expect(deviceFrom("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile", 390)).toBe("mobile");
    expect(deviceFrom("Mozilla/5.0 (iPad; CPU OS 17_0)", 820)).toBe("tablet");
    expect(deviceFrom("Mozilla/5.0 (X11; Linux x86_64)", 1440)).toBe("desktop");
  });
  it("always produces a payload the sign-up schema accepts, even with no stored touch", () => {
    const payload = attributionPayload(null);
    const parsed = signupSchema.parse({
      dateOfBirth: "1990-01-01",
      language: "en-ZA",
      firstName: "A",
      lastName: "B",
      marketingEmail: false,
      marketingWhatsapp: false,
      ref: null,
      attribution: payload,
    });
    expect(parsed.attribution?.first.landing).toBe("/");
  });
  it("does not fail sign-up when the attribution field is malformed", () => {
    const parsed = signupSchema.parse({
      dateOfBirth: "1990-01-01",
      language: "en-ZA",
      firstName: "A",
      lastName: "B",
      marketingEmail: false,
      marketingWhatsapp: false,
      ref: null,
      attribution: { first: 5 },
    });
    expect(parsed.attribution).toBeUndefined();
  });
});

describe("shortLinkTarget", () => {
  const base = {
    utm_source: "Meta",
    utm_medium: "paid social",
    utm_campaign: "derby_wk",
    utm_content: "c1",
    utm_term: null,
  };
  it("adds the link's tags and code to an on-site destination", () => {
    const out = shortLinkTarget("ab12cd3", { ...base, destination: "https://puntr.co.za/leagues" });
    expect(out).toBe(
      "/leagues?utm_source=meta&utm_medium=paid_social&utm_campaign=derby_wk&utm_content=c1&lc=ab12cd3",
    );
  });
  it("sends off-site or broken destinations to the home page", () => {
    expect(
      shortLinkTarget("ab12cd3", { ...base, destination: "https://evil.example/x" }).startsWith(
        "/?",
      ),
    ).toBe(true);
    expect(
      shortLinkTarget("ab12cd3", { ...base, destination: "//evil.example" }).startsWith("/?"),
    ).toBe(true);
    expect(shortLinkTarget("ab12cd3", { ...base, destination: null }).startsWith("/?")).toBe(true);
  });
});
