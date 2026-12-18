/**
 * Sign-up attribution (Campaign Manager 1). Remembers, for this browser tab only, which public campaign link
 * brought the visitor, so the server can record it with the new account.
 *
 * What is kept (sessionStorage, cleared when the tab closes): the public ad tags (utm_source, utm_medium,
 * utm_campaign, utm_content, utm_term), the Puntr short-link code (lc), a league invite code (from /l/CODE), a
 * referral code (ref), the landing path without its query string, and the time. None of it is personal information
 * and nothing is sent anywhere until the visitor creates an account. No cookie, no ID, no fingerprint.
 * The first touch is kept once; the last touch is replaced whenever a later link carries a campaign signal.
 */

export const TOUCH_KEY = "puntr:touch";
export const TAG_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;
export type TagKey = (typeof TAG_KEYS)[number];

export type Touch = Partial<Record<TagKey, string>> & {
  /** Puntr short-link code from /go/CODE. */
  lc?: string;
  /** Referral or ambassador code. */
  ref?: string;
  /** League invite code from /l/CODE. */
  league?: string;
  /** Landing path only; never the query string. */
  landing: string;
  at: string;
};
export type Journey = { first: Touch; last: Touch };
export type Device = "mobile" | "tablet" | "desktop";
export type AttributionPayload = {
  first: Touch;
  last: Touch;
  ref?: string;
  league?: string;
  device: Device;
};

const TAG = /^[a-z0-9_.-]{1,64}$/;
const CODE = /^[a-z0-9]{4,12}$/;
const REF = /^[A-Za-z0-9_-]{3,32}$/;
const LEAGUE = /^[A-Za-z0-9]{4,12}$/;
const MAX_AGE_MS = 90 * 86_400_000;

function clean(v: string | null | undefined, rx: RegExp, lower = true): string | undefined {
  const t = v?.trim();
  if (!t) return undefined;
  const x = lower ? t.toLowerCase() : t;
  return rx.test(x) ? x : undefined;
}

/** Builds a touch from a page URL. `signal` is false for a plain visit with no campaign information. */
export function touchFromUrl(
  search: string,
  pathname: string,
  now: Date = new Date(),
): { touch: Touch; signal: boolean } {
  const params = new URLSearchParams(search);
  const touch: Touch = { landing: "/", at: now.toISOString() };
  for (const k of TAG_KEYS) {
    const v = clean(params.get(k), TAG);
    if (v) touch[k] = v;
  }
  const lc = clean(params.get("lc"), CODE);
  if (lc) touch.lc = lc;
  const ref = clean(params.get("ref"), REF, false);
  if (ref) touch.ref = ref;
  const m = /^\/l\/([A-Za-z0-9]{4,12})\/?$/.exec(pathname);
  if (m?.[1]) touch.league = m[1].toUpperCase();
  // A league or referral code is never kept in the landing path.
  touch.landing = touch.league
    ? "/l"
    : /^\/[A-Za-z0-9/_.-]{0,120}$/.test(pathname)
      ? pathname
      : "/";
  const signal = Boolean(
    touch.utm_source ||
    touch.utm_campaign ||
    touch.utm_medium ||
    touch.lc ||
    touch.ref ||
    touch.league,
  );
  return { touch, signal };
}

export function nextJourney(
  previous: Journey | null,
  incoming: { touch: Touch; signal: boolean },
  now: Date = new Date(),
): Journey {
  const fresh = (t: Touch) => now.getTime() - Date.parse(t.at) <= MAX_AGE_MS;
  const kept = previous && fresh(previous.first) ? previous : null;
  if (!kept) return { first: incoming.touch, last: incoming.touch };
  return { first: kept.first, last: incoming.signal ? incoming.touch : kept.last };
}

function read(): Journey | null {
  try {
    const data = JSON.parse(window.sessionStorage.getItem(TOUCH_KEY) ?? "null") as Journey | null;
    return data?.first?.at && data.last?.at ? data : null;
  } catch {
    return null;
  }
}

/** Call once per full page load. Safe to call without consent: only public tags stay in this tab. */
export function captureTouch(
  search: string = typeof location !== "undefined" ? location.search : "",
  pathname: string = typeof location !== "undefined" ? location.pathname : "/",
) {
  if (typeof window === "undefined") return;
  try {
    if (pathname.startsWith("/admin") || pathname.startsWith("/dev")) return;
    const next = nextJourney(read(), touchFromUrl(search, pathname));
    window.sessionStorage.setItem(TOUCH_KEY, JSON.stringify(next));
  } catch {
    /* storage can be blocked; the server then records the sign-up as direct */
  }
}

export function deviceFrom(ua: string, width: number): Device {
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)))
    return "tablet";
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return "mobile";
  return width > 0 && width < 640 ? "mobile" : "desktop";
}

/** What is sent with the sign-up request. Always returns a payload, so every sign-up gets a row. */
export function attributionPayload(storedRef?: string | null): AttributionPayload {
  const device =
    typeof navigator === "undefined" || typeof window === "undefined"
      ? "desktop"
      : deviceFrom(navigator.userAgent, window.innerWidth);
  const j = typeof window === "undefined" ? null : read();
  const now = new Date().toISOString();
  const direct: Touch = { landing: "/", at: now };
  const first = j?.first ?? direct;
  const last = j?.last ?? first;
  const ref =
    clean(first.ref ?? last.ref ?? storedRef, REF, false) ??
    clean(last.ref ?? storedRef, REF, false);
  const league = clean(last.league ?? first.league, LEAGUE, false);
  return { first, last, ...(ref ? { ref } : {}), ...(league ? { league } : {}), device };
}
