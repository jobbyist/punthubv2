/**
 * Ambassador link capture. The click id returned by the database waits in this browser until the
 * visitor creates an account; the database decides whether it counts. A random browser ID for
 * unique-click counts is kept only while Analytics is accepted.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { hasCurrentNoticeConsent } from "@/lib/consent";

export const CLICK_KEY = "puntr:ambassador";
export const VISITOR_KEY = "puntr:ambassador-visitor";
const REUSE_MS = 30 * 60_000;
const KEEP_MS = 30 * 86_400_000;

export type StoredClick = { id: string; code: string; at: number };

export function refFrom(search: string): string | null {
  const ref = new URLSearchParams(search).get("ref")?.trim().toUpperCase() ?? "";
  return /^[A-Z0-9_-]{3,32}$/.test(ref) ? ref : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Browser storage can be edited, so the shape is checked before use. */
export function isClick(c: unknown): c is StoredClick {
  const v = c as Partial<StoredClick> | null;
  return (
    typeof v?.id === "string" &&
    UUID.test(v.id) &&
    typeof v.code === "string" &&
    typeof v.at === "number"
  );
}

export function readClick(now = Date.now()): StoredClick | null {
  try {
    const c = JSON.parse(window.localStorage.getItem(CLICK_KEY) ?? "null") as StoredClick | null;
    if (isClick(c) && now - c.at <= KEEP_MS) return c;
    if (c) window.localStorage.removeItem(CLICK_KEY);
  } catch {
    /* storage can be blocked */
  }
  return null;
}

function visitorId(): string | null {
  try {
    if (!hasCurrentNoticeConsent("analytics")) {
      window.localStorage.removeItem(VISITOR_KEY);
      return null;
    }
    let id = window.localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

const rpc = (fn: string, args: Record<string, unknown>) =>
  (supabase as unknown as SupabaseClient).rpc(fn, args);

export async function captureAmbassadorClick(): Promise<void> {
  const code = refFrom(window.location.search);
  if (!code) return;
  const prior = readClick();
  if (prior?.code === code && Date.now() - prior.at < REUSE_MS) return;
  const { data } = await rpc("record_ambassador_click", {
    p_code: code,
    p_visitor: visitorId(),
    p_path: window.location.pathname,
  });
  // Unknown codes (including member invite codes) return nothing and store nothing.
  if (typeof data !== "string") return;
  try {
    window.localStorage.setItem(CLICK_KEY, JSON.stringify({ id: data, code, at: Date.now() }));
  } catch {
    /* storage can be blocked */
  }
}

/** Safe to call repeatedly. Keeps the click only while the account does not exist yet. */
export async function claimAmbassadorClick(): Promise<void> {
  const click = readClick();
  if (!click) return;
  const { data, error } = await rpc("claim_ambassador_referral", { p_click: click.id });
  if (error || data === "signed_out" || data === "no_profile") return;
  try {
    window.localStorage.removeItem(CLICK_KEY);
  } catch {
    /* storage can be blocked */
  }
}
