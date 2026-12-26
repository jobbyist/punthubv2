import { describe, expect, it } from "vitest";

import {
  EMPTY_OVERLAY_STATE,
  OVERLAY_MAX_PER_SESSION,
  OVERLAY_MIN_GAP_MS,
  adsAllowedOn,
  bannerPlacement,
  bookmakerAdsAllowedOn,
  overlayDue,
  parseInventory,
  parseOverlayState,
  partnerHeldFrom,
  pickAdUnit,
  pickOverlayUnit,
  slotRoll,
  withAdBreaks,
  type AdCreative,
  type AdPartner,
} from "./ads";

const hwb: AdPartner = {
  id: "p1",
  name: "Hollywoodbets",
  slug: "hollywoodbets",
  tracking_link: "https://aff.example/hwb",
  website_url: null,
};
const xbet: AdPartner = {
  id: "p2",
  name: "1xBet",
  slug: "1xbet",
  tracking_link: "https://aff.example/1x",
  website_url: null,
};
const creative = (over: Partial<AdCreative>): AdCreative => ({
  id: "c1",
  partner_id: "p1",
  partner_name: "Hollywoodbets",
  partner_slug: "hollywoodbets",
  format: "card",
  headline: "Approved headline",
  body: null,
  cta_label: "Join",
  image_url: null,
  tracking_link: "https://aff.example/hwb-promo",
  terms_line: "18+ T&Cs apply",
  placements: [],
  weight: 1,
  ...over,
});

describe("pickAdUnit", () => {
  it("returns nothing without live partners", () => {
    expect(
      pickAdUnit({ partners: [], creatives: [creative({})] }, "newsroom", "card", 0),
    ).toBeNull();
  });
  it("prefers an approved creative for the format and placement", () => {
    const unit = pickAdUnit(
      { partners: [hwb, xbet], creatives: [creative({})] },
      "newsroom",
      "card",
      0.2,
    );
    expect(unit?.creativeId).toBe("c1");
    expect(unit?.href).toBe("https://aff.example/hwb-promo");
  });
  it("skips creatives for another placement or format, and falls back to a neutral default", () => {
    const creatives = [
      creative({ placements: ["teams"] }),
      creative({ id: "c2", format: "banner" }),
    ];
    const unit = pickAdUnit({ partners: [hwb, xbet], creatives }, "newsroom", "card", 0.9);
    expect(unit?.creativeId).toBeNull();
    expect(unit?.partnerName).toBe("1xBet");
    expect(unit?.ctaLabel).toBeNull();
  });
  it("ignores creatives whose partner is no longer live", () => {
    const unit = pickAdUnit({ partners: [xbet], creatives: [creative({})] }, "newsroom", "card", 0);
    expect(unit?.partnerId).toBe("p2");
    expect(unit?.creativeId).toBeNull();
  });
});

describe("fair turns", () => {
  const overlays = [
    creative({ id: "o1", format: "overlay" }),
    creative({ id: "o2", format: "overlay", partner_id: "p2", partner_name: "1xBet" }),
  ];

  it("gives each partner the same share, however many creatives one has", () => {
    const inv = { partners: [hwb, xbet], creatives: [creative({}), creative({ id: "c9" })] };
    const got = [0, 0.25, 0.5, 0.75].map((r) => pickAdUnit(inv, "newsroom", "card", r)?.partnerId);
    expect(got).toEqual(["p1", "p1", "p2", "p2"]);
  });

  it("moves to the next bookmaker with each full-screen ad in a visit", () => {
    const inv = { partners: [hwb, xbet], creatives: overlays };
    const visit = (start: number) =>
      [0, 1, 2].map((shown) => pickOverlayUnit(inv, start, shown)?.partnerId);
    expect(visit(0)).toEqual(["p1", "p2", "p1"]);
    expect(visit(0.9)).toEqual(["p2", "p1", "p2"]);
  });

  it("never shows a full-screen ad without wording the bookmaker approved", () => {
    expect(pickOverlayUnit({ partners: [hwb], creatives: [creative({})] }, 0, 0)).toBeNull();
    const inv = { partners: [hwb, xbet], creatives: [overlays[1]!] };
    expect([0, 1].map((n) => pickOverlayUnit(inv, 0, n)?.partnerId)).toEqual(["p2", "p2"]);
  });
});

describe("the spots added on 29 December 2026", () => {
  it("need approved wording", () => {
    const inv = { partners: [hwb], creatives: [] as AdCreative[] };
    expect(pickAdUnit(inv, "matchday-list", "banner", 0)).toBeNull();
    expect(pickAdUnit(inv, "newsroom", "banner", 0)).not.toBeNull();
    const ok = { partners: [hwb], creatives: [creative({ format: "banner" })] };
    expect(pickAdUnit(ok, "matchday-list", "banner", 0)?.creativeId).toBe("c1");
  });

  it("leave 1xBet out for now, and keep it on match cards", () => {
    const inv = {
      partners: [xbet],
      creatives: [creative({ partner_id: "p2", format: "banner" })],
    };
    expect(pickAdUnit(inv, "homepage-top", "banner", 0)).toBeNull();
    expect(partnerHeldFrom("1xbet", "match-page")).toBe(true);
    expect(partnerHeldFrom("1xbet", "match-card")).toBe(false);
    expect(partnerHeldFrom("hollywoodbets", "homepage-top")).toBe(false);
  });
});

describe("interstitial frequency cap", () => {
  it("waits for the third page view, then at least four more views", () => {
    const first = (views: number) => overlayDue({ ...EMPTY_OVERLAY_STATE, views }, 0);
    expect([1, 2, 3, 4].map(first)).toEqual([false, false, true, true]);
    const after = (views: number) =>
      overlayDue(
        { views, shown: 1, lastShownAt: 1, lastShownView: 3, start: 0 },
        1 + OVERLAY_MIN_GAP_MS,
      );
    expect([4, 6, 7, 9].map(after)).toEqual([false, false, true, true]);
  });
  it("respects the minimum gap and the per-session maximum", () => {
    const now = 10_000_000;
    const base = { views: 7, shown: 1, lastShownView: 3, start: 0 };
    expect(overlayDue({ ...base, lastShownAt: now - 1000 }, now)).toBe(false);
    expect(overlayDue({ ...base, lastShownAt: now - OVERLAY_MIN_GAP_MS }, now)).toBe(true);
    expect(overlayDue({ ...base, shown: OVERLAY_MAX_PER_SESSION, lastShownAt: 0 }, now)).toBe(
      false,
    );
  });
  it("shows no banner or interstitial on sign-up, payment, legal or help pages", () => {
    for (const p of [
      "/join",
      "/pricing",
      "/wallet",
      "/admin",
      "/responsible-play",
      "/terms",
      "/privacy",
      "/cookies",
      "/refunds",
      "/affiliate-disclosure",
      "/support",
      "/auth/callback",
    ]) {
      expect(adsAllowedOn(p)).toBe(false);
    }
    expect(adsAllowedOn("/newsroom")).toBe(true);
    expect(adsAllowedOn("/teams")).toBe(true);
  });
  it("keeps bookmaker ads, and only those, out of Fantasy Arena", () => {
    for (const p of ["/fantasy-arena", "/fantasy-arena/play/squad"]) {
      expect(bookmakerAdsAllowedOn(p)).toBe(false);
      expect(adsAllowedOn(p)).toBe(true);
    }
    expect(bookmakerAdsAllowedOn("/fixtures")).toBe(true);
    expect(bookmakerAdsAllowedOn("/pricing")).toBe(false);
  });
  it("parses stored state defensively", () => {
    expect(parseOverlayState("not json")).toEqual(EMPTY_OVERLAY_STATE);
    expect(parseOverlayState('{"views":-1,"shown":2}')).toEqual({
      views: 0,
      shown: 2,
      lastShownAt: 0,
      lastShownView: 0,
      start: 0,
    });
  });
});

describe("helpers", () => {
  it("names the banner placement after the section shown", () => {
    expect(bannerPlacement("/")).toBe("homepage");
    expect(bannerPlacement("/newsroom/some-story")).toBe("newsroom-banner");
    expect(bannerPlacement(`/${"x".repeat(80)}`)).toMatch(/^[a-z0-9-]{1,40}$/);
  });
  it("gives a stable roll per seed", () => {
    expect(slotRoll("newsroom-1")).toBe(slotRoll("newsroom-1"));
    expect(slotRoll("a")).toBeGreaterThanOrEqual(0);
    expect(slotRoll("a")).toBeLessThan(1);
  });
  it("inserts ad breaks between items, never at the end", () => {
    const out = withAdBreaks([1, 2, 3, 4], 2).map((x) => (x.kind === "ad" ? "ad" : x.item));
    expect(out).toEqual([1, 2, "ad", 3, 4]);
  });
});

describe("parseInventory", () => {
  it("keeps partners with a tracking link and names a missing slug", () => {
    const partner = { id: "1", name: "Bet One", tracking_link: "https://example.com/one" };
    expect(parseInventory({ partners: [partner, { id: "2", name: "No link" }] })).toEqual({
      partners: [{ ...partner, slug: "bet-one", website_url: null }],
      creatives: [],
    });
    expect(parseInventory(null)).toEqual({ partners: [], creatives: [] });
  });

  it("drops a partner or an advert whose link is not https", () => {
    const bad = { id: "1", name: "Bad", tracking_link: "javascript:alert(1)" };
    const good = { id: "2", tracking_link: "https://example.com/two" };
    expect(parseInventory({ partners: [bad], creatives: [bad, good] })).toEqual({
      partners: [],
      creatives: [good],
    });
  });
});
