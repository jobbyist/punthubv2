/**
 * "Bring your pool over" (Comparisons recommendation 4, owner approved 19 Dec 2026).
 *
 * A captain turns a pool that runs somewhere else into a Mini-League in one tap and shares it on WhatsApp from their
 * own phone. Nothing is read, copied or imported from another platform: Puntr only stores a label for where the pool
 * ran (`origin`), the size the captain expects and when it moved. Product copy never names a rival (owner decision).
 */
import { supabase } from "@/integrations/supabase/client";
import { leagueInviteUrl } from "@/lib/leagues-data";

/** Where a pool runs now. Labels in the `pools` namespace under `origin.<key>`; no rival is named. */
export const POOL_ORIGINS = [
  "whatsapp_sheet",
  "predictor_app",
  "fpl",
  "bookmaker_predictor",
  "other",
] as const;
export type PoolOrigin = (typeof POOL_ORIGINS)[number];

/** Size bands. The server sets the member cap: 30 up to 30 people, 50 above that (an admin raises 51 to 100). */
export const POOL_SIZES = ["2-10", "11-30", "31-50", "51-100"] as const;
export type PoolSize = (typeof POOL_SIZES)[number];

/** Competitions a moved pool can count. Empty means all football. Values match `fixtures.competition`. */
export const POOL_COMPETITIONS = [
  { key: "psl", value: "Betway Premiership" },
  { key: "epl", value: "Premier League" },
  { key: "ucl", value: "UEFA Champions League" },
] as const;
export type PoolCompetitionKey = (typeof POOL_COMPETITIONS)[number]["key"];

/** WhatsApp messages a captain can send. Copy in the `pools` namespace under `message.<kind>`. */
export const POOL_MESSAGES = ["move", "nudge", "description"] as const;
/** Where an invite link was shared from, for `utm_content`: a WhatsApp message or the captain's QR code. */
export type PoolMessage = (typeof POOL_MESSAGES)[number] | "qr";

/** Error suffixes under `pools:errors.`. `leagues` errors cover the shared checks. */
export const POOL_ERROR_KEYS = ["origin", "size", "name", "weekly", "generic"] as const;

/** Event names fired for pool moves (category `engagement`; consent-gated through `trackEvent`). */
export const POOL_EVENTS = [
  "pool_move_opened",
  "pool_move_created",
  "pool_move_failed",
  "pool_move_shared",
  "pool_invite_viewed",
  "pool_invite_joined",
] as const;

export function isPoolOrigin(v: unknown): v is PoolOrigin {
  return typeof v === "string" && (POOL_ORIGINS as readonly string[]).includes(v);
}

/** Pool-specific error key for a server message, or null when the shared leagues errors apply. */
export function poolErrorKey(message: string): (typeof POOL_ERROR_KEYS)[number] | null {
  const m = message.toLowerCase();
  if (m.includes("where your pool")) return "origin";
  if (m.includes("pool size")) return "size";
  if (m.includes("pool name")) return "name";
  if (m.includes("2 pools a week")) return "weekly";
  return null;
}

/**
 * Tracked invite link for a WhatsApp message. The tags are plain campaign labels, never personal data, so the
 * sign-ups and joins a moved pool brings can be counted.
 */
export function poolInviteUrl(code: string, message: PoolMessage): string {
  return `${leagueInviteUrl(code)}?utm_source=whatsapp&utm_medium=pool_move&utm_campaign=bring_your_pool&utm_content=${message}`;
}

export interface PoolMoveResult {
  id: string;
  code: string;
}

export async function createPoolLeague(input: {
  name: string;
  origin: PoolOrigin;
  size: PoolSize;
  competitions: PoolCompetitionKey[];
}): Promise<PoolMoveResult> {
  const values = POOL_COMPETITIONS.filter((c) => input.competitions.includes(c.key)).map(
    (c) => c.value,
  );
  const { data, error } = await supabase.rpc("create_pool_league", {
    p_name: input.name.trim(),
    p_origin: input.origin,
    p_size: input.size,
    ...(values.length ? { p_competitions: values } : {}),
  });
  if (error) throw error;
  const row = (data ?? [])[0] as { league_id: string; code: string } | undefined;
  if (!row) throw new Error("generic");
  return { id: row.league_id, code: row.code };
}

export interface CaptainProgress {
  joined: number;
  expected: number | null;
  joined_48h: number;
  moved_at: string | null;
  origin: string;
}

/** Captain only; null for anyone else or an archived league. */
export async function fetchCaptainProgress(leagueId: string): Promise<CaptainProgress | null> {
  const { data, error } = await supabase.rpc("league_captain_progress", { p_league: leagueId });
  if (error) throw error;
  return ((data ?? [])[0] as CaptainProgress | undefined) ?? null;
}

/** Share of the expected size that has joined, 0 to 100. */
export function joinedPercent(joined: number, expected: number | null): number {
  if (!expected || expected <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((joined / expected) * 100)));
}

/**
 * The nudge card shows 48 hours after the move while fewer than half the expected members have joined.
 */
export function shouldNudge(p: CaptainProgress, now: Date = new Date()): boolean {
  if (!p.moved_at || !p.expected) return false;
  const age = now.getTime() - Date.parse(p.moved_at);
  return age >= 48 * 3600_000 && p.joined * 2 < p.expected;
}

// ---------------------------------------------------------------------------------------------------------------
// A pending invite survives sign-up, so a new member is joined without tapping Join again.
// The invite code identifies a league, not a person. It is kept on this device only and expires after 24 hours.

const PENDING_KEY = "puntr:pending-league";
const PENDING_TTL_MS = 24 * 3600_000;
const CODE_RE = /^[A-HJ-NP-Z2-9]{7}$/;

export function rememberPendingLeague(code: string, now: Date = new Date()) {
  if (!CODE_RE.test(code)) return;
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify({ code, at: now.getTime() }));
  } catch {
    /* storage can be blocked; the member taps Join instead */
  }
}

/** The saved invite code, or null when none is saved or it is older than 24 hours. Does not clear it. */
export function pendingLeague(now: Date = new Date()): string | null {
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as { code?: unknown; at?: unknown };
    const fresh = typeof data.at === "number" && now.getTime() - data.at <= PENDING_TTL_MS;
    if (typeof data.code === "string" && CODE_RE.test(data.code) && fresh) return data.code;
    window.localStorage.removeItem(PENDING_KEY);
    return null;
  } catch {
    // An unreadable entry is cleared, so it can't block the next invite.
    forgetPendingLeague();
    return null;
  }
}

export function forgetPendingLeague() {
  try {
    window.localStorage.removeItem(PENDING_KEY);
  } catch {
    /* nothing to do */
  }
}
