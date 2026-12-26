/**
 * Ads and affiliate units: pure selection and frequency-cap logic (no React, no Supabase), so it is unit tested.
 * Rules (CLAUDE.md Affiliates + owner request 28 Nov 2026):
 * - Only live, licensed partners from the public views; creatives only once the partner approved them.
 * - Every unit is labelled "Ad" and carries 18+ / T&Cs / the helpline.
 * - Puntr Pro members, guests who have not confirmed 18+ and members on a break never see a unit.
 * - Interstitials are frequency capped, dismissible at once and close on their own after a few seconds.
 */

export type AdFormat = "banner" | "card" | "text_link" | "overlay";

export type AdPartner = {
  id: string;
  name: string;
  slug: string | null;
  tracking_link: string;
  website_url: string | null;
};

export type AdCreative = {
  id: string;
  partner_id: string;
  partner_name: string;
  partner_slug: string | null;
  format: AdFormat;
  headline: string;
  body: string | null;
  cta_label: string;
  image_url: string | null;
  tracking_link: string;
  terms_line: string | null;
  placements: string[];
  weight: number;
};

/** What a slot renders: a partner-approved creative, or Puntr's neutral default unit for a live partner. */
export type AdUnit = {
  partnerId: string;
  partnerName: string;
  partnerSlug: string | null;
  creativeId: string | null;
  headline: string;
  body: string | null;
  ctaLabel: string | null;
  imageUrl: string | null;
  href: string;
  termsLine: string | null;
};

/** Seconds an interstitial stays up before it closes itself (owner: 5 to 10 seconds). */
export const OVERLAY_SECONDS = 8;
/** First interstitial no earlier than this many page views in a session, then every OVERLAY_EVERY views. */
export const OVERLAY_FIRST_AFTER = 3;
export const OVERLAY_EVERY = 4;
/** At least this long between two interstitials, and never more than OVERLAY_MAX_PER_SESSION per session. */
export const OVERLAY_MIN_GAP_MS = 3 * 60_000;
export const OVERLAY_MAX_PER_SESSION = 3;

/** Routes that never show a bookmaker banner or interstitial: sign-up, payments, help, legal and admin. */
const AD_FREE_ROUTES = [
  /^\/(join|verify|auth|reset-password|unsubscribe|coming-soon|founding)(\/|$)/,
  /^\/(admin|dev|account|wallet|pricing)(\/|$)/,
  /^\/(responsible-play|terms|privacy|cookies|refunds|affiliate-disclosure|support)(\/|$)/,
];

export function adsAllowedOn(path: string): boolean {
  return !AD_FREE_ROUTES.some((re) => re.test(path));
}

/** Where a bookmaker ad may show: as above, and never on the free Fantasy Arena game (owner's open question, 26 Dec 2026). */
export function bookmakerAdsAllowedOn(path: string): boolean {
  return adsAllowedOn(path) && !/^\/fantasy-arena(\/|$)/.test(path);
}

export type OverlayState = {
  views: number;
  shown: number;
  lastShownAt: number;
  /** Page-view count when the last interstitial showed. */
  lastShownView: number;
  /** Where this visit starts in the order of partners, in [0, 1). */
  start: number;
};
export const EMPTY_OVERLAY_STATE: OverlayState = {
  views: 0,
  shown: 0,
  lastShownAt: 0,
  lastShownView: 0,
  start: 0,
};

/** Decide on a page view whether an interstitial is due. `state.views` already counts this view. */
export function overlayDue(state: OverlayState, now: number): boolean {
  if (state.shown >= OVERLAY_MAX_PER_SESSION) return false;
  if (state.views < OVERLAY_FIRST_AFTER) return false;
  if (state.shown > 0 && state.views - state.lastShownView < OVERLAY_EVERY) return false;
  return !state.lastShownAt || now - state.lastShownAt >= OVERLAY_MIN_GAP_MS;
}

export function parseOverlayState(raw: string | null): OverlayState {
  if (!raw) return EMPTY_OVERLAY_STATE;
  try {
    const v = JSON.parse(raw) as Partial<OverlayState>;
    const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : 0);
    return {
      views: n(v.views),
      shown: n(v.shown),
      lastShownAt: n(v.lastShownAt),
      lastShownView: n(v.lastShownView),
      start: Math.min(n(v.start), 0.999999),
    };
  } catch {
    return EMPTY_OVERLAY_STATE;
  }
}

function creativeFits(c: AdCreative, placement: string, format: AdFormat): boolean {
  if (c.format !== format) return false;
  return c.placements.length === 0 || c.placements.includes(placement);
}

/** Weighted pick; `roll` in [0, 1). */
function weighted<T extends { weight: number }>(items: T[], roll: number): T | undefined {
  const total = items.reduce((s, x) => s + Math.max(1, x.weight), 0);
  let at = roll * total;
  for (const x of items) {
    at -= Math.max(1, x.weight);
    if (at < 0) return x;
  }
  return items[items.length - 1];
}

/**
 * The spots added on 29 December 2026. They show only wording or artwork the bookmaker approved (Admin > Affiliates >
 * creatives), never Puntr's default unit.
 */
export const APPROVED_ONLY_SPOTS: ReadonlySet<string> = new Set([
  "homepage-top",
  "matchday-list",
  "fixtures-list",
  "live-scores-list",
  "results-list",
  "side-column",
]);

/** Kept off the spots above and the match page until the owner says otherwise (26 Dec 2026). */
const HELD_PARTNERS: ReadonlySet<string> = new Set(["1xbet"]);

export function partnerHeldFrom(slug: string | null, placement: string): boolean {
  return (
    slug !== null &&
    HELD_PARTNERS.has(slug) &&
    (APPROVED_ONLY_SPOTS.has(placement) || placement === "match-page")
  );
}

type Inventory = { partners: AdPartner[]; creatives: AdCreative[] };

/** Each partner that may fill a slot, with the approved creatives that fit it. */
function candidates({ partners, creatives }: Inventory, placement: string, format: AdFormat) {
  // A full-screen ad always needs the partner's own approved wording.
  const approvedOnly = format === "overlay" || APPROVED_ONLY_SPOTS.has(placement);
  return partners
    .filter((p) => !partnerHeldFrom(p.slug, placement))
    .map((partner) => ({
      partner,
      fits: creatives.filter(
        (c) => c.partner_id === partner.id && creativeFits(c, placement, format),
      ),
    }))
    .filter((x) => x.fits.length > 0 || !approvedOnly);
}

function toUnit(
  { partner: p, fits }: { partner: AdPartner; fits: AdCreative[] },
  roll: number,
): AdUnit {
  const c = weighted(fits, roll);
  return {
    partnerId: p.id,
    partnerName: p.name,
    partnerSlug: p.slug,
    creativeId: c?.id ?? null,
    headline: c?.headline ?? p.name,
    body: c?.body ?? null,
    ctaLabel: c?.cta_label ?? null,
    imageUrl: c?.image_url ?? null,
    href: c?.tracking_link ?? p.tracking_link,
    termsLine: c?.terms_line ?? null,
  };
}

/**
 * Choose the unit for a slot. The partner comes first, so every live partner gets an equal share; then its approved
 * creative for the format and placement, or Puntr's neutral default unit (name, logo, link; no invented offers).
 * `roll` in [0, 1) rotates both.
 */
export function pickAdUnit(
  inventory: Inventory,
  placement: string,
  format: AdFormat,
  roll: number,
): AdUnit | null {
  const list = candidates(inventory, placement, format);
  if (list.length === 0) return null;
  const at = Math.min(Math.max(roll, 0), 0.999999) * list.length;
  return toUnit(list[Math.floor(at)]!, at % 1);
}

/** Full-screen ads take turns: a visit starts at a random partner (`start`) and moves to the next each time. */
export function pickOverlayUnit(inventory: Inventory, start: number, shown: number): AdUnit | null {
  const list = candidates(inventory, "interstitial", "overlay");
  if (list.length === 0) return null;
  return toUnit(list[(Math.floor(start * list.length) + shown) % list.length]!, Math.random());
}

/** The bookmaker's own colour behind its logo plate. */
const PARTNER_COLOURS: Readonly<Record<string, string>> = {
  "10bet": "#000000",
  "1xbet": "#0b2f56",
  hollywoodbets: "#4a1a8c",
};
export const partnerColour = (slug: string | null) => PARTNER_COLOURS[slug ?? ""] ?? "#0d0d0d";

/** Stable roll per slot so a unit does not change on every re-render. */
export function slotRoll(seed: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10_000) / 10_000;
}

/** Insert an ad marker after every `every` items (never after the last item). */
export function withAdBreaks<T>(
  items: T[],
  every: number,
): ({ kind: "item"; item: T } | { kind: "ad"; index: number })[] {
  const out: ({ kind: "item"; item: T } | { kind: "ad"; index: number })[] = [];
  let ads = 0;
  items.forEach((item, i) => {
    out.push({ kind: "item", item });
    if (every > 0 && (i + 1) % every === 0 && i < items.length - 1)
      out.push({ kind: "ad", index: ads++ });
  });
  return out;
}

/** Ledger placement for the site-wide banner: the section it was shown on, e.g. "newsroom-banner". */
export function bannerPlacement(path: string): string {
  const section = (path.split("/")[1] ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "");
  return section ? `${section.slice(0, 33)}-banner` : "homepage";
}

const isHttps = (link: unknown) => typeof link === "string" && /^https:\/\//i.test(link);

/** What /api/live-partners answers, made safe for the ad spots: only https links reach a button. */
export function parseInventory(body: unknown): { partners: AdPartner[]; creatives: AdCreative[] } {
  const { partners, creatives } = (body ?? {}) as { partners?: unknown; creatives?: unknown };
  return {
    partners: ((Array.isArray(partners) ? partners : []) as Record<string, unknown>[])
      .filter((r) => r["id"] && r["name"] && isHttps(r["tracking_link"]))
      .map((r) => ({
        id: String(r["id"]),
        name: String(r["name"]),
        slug:
          typeof r["slug"] === "string"
            ? r["slug"]
            : String(r["name"])
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, ""),
        tracking_link: String(r["tracking_link"]),
        website_url: typeof r["website_url"] === "string" ? r["website_url"] : null,
      })),
    creatives: ((Array.isArray(creatives) ? creatives : []) as AdCreative[]).filter((c) =>
      isHttps(c?.tracking_link),
    ),
  };
}
