import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

/** One row of `popup_settings`. The row `global` is the master switch and the daily cap. */
export interface PopupRow {
  key: string;
  label: string;
  description: string | null;
  enabled: boolean;
  audience: "all" | "guests" | "members";
  paths: string[];
  exclude_paths: string[];
  delay_seconds: number;
  frequency: "once" | "session" | "daily" | "every_visit";
  cooldown_hours: number;
  starts_at: string | null;
  ends_at: string | null;
  priority: number;
  max_per_day: number;
}

/** Pop-ups the app mounts. The Festive League one needs its row to exist; the others keep working without one. */
export const POPUP_KEYS = ["festive_league", "whats_new", "npi", "exit_promos"] as const;
export type PopupKey = (typeof POPUP_KEYS)[number];

export const POPUP_FREQUENCIES = ["once", "session", "daily", "every_visit"] as const;
export const POPUP_AUDIENCES = ["all", "guests", "members"] as const;

/** Pages where no pop-up ever shows: sign-up, money, accounts, safety, legal, and the pages the pop-up points to. */
export const POPUP_NEVER_PATHS =
  /^\/(join|admin|wallet|account|responsible-play|privacy|terms|cookies|refunds|affiliate-disclosure|support|feedback|referrals|rewards|leagues|l)(\/|$)/;

export interface PopupContext {
  signedIn: boolean;
  path: string;
  now: number;
}

export interface PopupHistory {
  /** Last time this pop-up opened (ms), from this browser. */
  lastShown: number | null;
  /** Opened in this browser session. */
  shownThisSession: boolean;
  /** Pop-ups of any kind opened today in this browser. */
  shownToday: number;
}

export type PopupVerdict = { allowed: true; delayMs: number } | { allowed: false; reason: string };

/** A path matches a prefix on a segment boundary: "/fixtures" matches "/fixtures/9" but not "/fixturesX". */
export function pathMatches(path: string, prefixes: readonly string[]): boolean {
  return prefixes.some((p) => {
    if (p === "/") return path === "/";
    const base = p.endsWith("/") ? p.slice(0, -1) : p;
    return path === base || path.startsWith(`${base}/`);
  });
}

const DAY_MS = 86_400_000;
/** Day number in South African time, so "daily" rolls over at local midnight. */
export const sastDay = (ms: number) => Math.floor((ms + 2 * 3_600_000) / DAY_MS);

/**
 * Whether a pop-up may open right now. Pure, so the same rules run in the app and in tests.
 * `timing: false` skips frequency, delay and the daily cap, for pop-ups that already keep their own schedule.
 */
export function popupVerdict(
  rows: readonly PopupRow[] | null,
  key: string,
  ctx: PopupContext,
  history: PopupHistory,
  opts: { timing?: boolean } = {},
): PopupVerdict {
  const timing = opts.timing ?? true;
  const row = rows?.find((r) => r.key === key);
  const master = rows?.find((r) => r.key === "global");
  // Without settings (still loading, or the request failed) only the long-standing pop-ups carry on.
  if (!row)
    return key === "festive_league"
      ? { allowed: false, reason: "no_settings" }
      : { allowed: true, delayMs: 0 };
  if (master && !master.enabled) return { allowed: false, reason: "master_off" };
  if (!row.enabled) return { allowed: false, reason: "disabled" };
  if (row.audience === "guests" && ctx.signedIn) return { allowed: false, reason: "audience" };
  if (row.audience === "members" && !ctx.signedIn) return { allowed: false, reason: "audience" };
  if (row.starts_at && ctx.now < Date.parse(row.starts_at))
    return { allowed: false, reason: "not_started" };
  if (row.ends_at && ctx.now >= Date.parse(row.ends_at)) return { allowed: false, reason: "ended" };
  if (pathMatches(ctx.path, row.exclude_paths)) return { allowed: false, reason: "excluded_page" };
  if (row.paths.length > 0 && !pathMatches(ctx.path, row.paths))
    return { allowed: false, reason: "page" };
  if (!timing) return { allowed: true, delayMs: 0 };
  if (POPUP_NEVER_PATHS.test(ctx.path)) return { allowed: false, reason: "quiet_page" };

  const dailyCap = master?.max_per_day ?? 1;
  if (dailyCap > 0 && history.shownToday >= dailyCap)
    return { allowed: false, reason: "daily_cap" };
  if (row.frequency === "once" && history.lastShown !== null)
    return { allowed: false, reason: "once" };
  if (row.frequency === "session" && history.shownThisSession)
    return { allowed: false, reason: "session" };
  if (
    row.frequency === "daily" &&
    history.lastShown !== null &&
    sastDay(history.lastShown) === sastDay(ctx.now)
  )
    return { allowed: false, reason: "today" };
  if (history.lastShown !== null && ctx.now - history.lastShown < row.cooldown_hours * 3_600_000)
    return { allowed: false, reason: "cooldown" };
  return { allowed: true, delayMs: row.delay_seconds * 1000 };
}

const db = () => supabase as unknown as SupabaseClient;

let cache: { at: number; rows: PopupRow[] | null } | null = null;
let inflight: Promise<PopupRow[] | null> | null = null;

/** Settings are public and small. Cached for a minute; null when they cannot be read. */
export function loadPopupSettings(force = false): Promise<PopupRow[] | null> {
  if (!force && cache && Date.now() - cache.at < 60_000) return Promise.resolve(cache.rows);
  inflight ??= Promise.resolve(db().rpc("popup_settings_public"))
    .then(({ data, error }) => {
      const rows = error || !Array.isArray(data) ? null : (data as PopupRow[]);
      cache = { at: Date.now(), rows };
      return rows;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function clearPopupSettingsCache() {
  cache = null;
}

const LAST = (key: string) => `puntr:popup:${key}`;
const DAY = "puntr:popup:day";

export function readPopupHistory(key: string, now = Date.now()): PopupHistory {
  try {
    const last = Number(window.localStorage.getItem(LAST(key)));
    const day = JSON.parse(window.localStorage.getItem(DAY) ?? "null") as {
      d: number;
      n: number;
    } | null;
    return {
      lastShown: Number.isFinite(last) && last > 0 ? last : null,
      shownThisSession: window.sessionStorage.getItem(LAST(key)) === "1",
      shownToday: day && day.d === sastDay(now) ? day.n : 0,
    };
  } catch {
    // Without storage a pop-up could not remember it was shown, so none opens.
    return { lastShown: now, shownThisSession: true, shownToday: 99 };
  }
}

export function recordPopupShown(key: string, now = Date.now()) {
  try {
    window.localStorage.setItem(LAST(key), String(now));
    window.sessionStorage.setItem(LAST(key), "1");
    const day = JSON.parse(window.localStorage.getItem(DAY) ?? "null") as {
      d: number;
      n: number;
    } | null;
    const d = sastDay(now);
    window.localStorage.setItem(DAY, JSON.stringify({ d, n: day && day.d === d ? day.n + 1 : 1 }));
  } catch {
    /* storage blocked */
  }
}

/** Counts a view, click or dismissal. No identity is sent. */
export function logPopupEvent(
  key: string,
  event: "shown" | "clicked" | "dismissed",
  signedIn: boolean,
) {
  void Promise.resolve(
    db().rpc("popup_event", { p_key: key, p_event: event, p_signed_in: signedIn }),
  ).catch(() => undefined);
}
