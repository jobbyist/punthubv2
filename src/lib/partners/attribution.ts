/**
 * First and last campaign touch for registration attribution. Stored in this browser only while the
 * visitor accepts Analytics, removed when they withdraw, and sent once when they create an account.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { currentUtm, type Utm } from "@/lib/campaign";
import { hasCurrentNoticeConsent } from "@/lib/consent";

export const ATTRIBUTION_KEY = "puntr:attribution";
/** Touches older than this are dropped. Reports apply their own window (default 30 days). */
export const ATTRIBUTION_MAX_DAYS = 90;

export type Touch = { campaign?: string; source?: string; medium?: string; at: string };
export type Journey = { first: Touch; last: Touch };

export function nextJourney(previous: Journey | null, utm: Utm, now = new Date()): Journey | null {
  const fresh = (t: Touch) => now.getTime() - Date.parse(t.at) <= ATTRIBUTION_MAX_DAYS * 86_400_000;
  const kept = previous && fresh(previous.first) ? previous : null;
  if (!utm.utm_campaign)
    return (
      kept ??
      (previous && fresh(previous.last) ? { first: previous.last, last: previous.last } : null)
    );
  const touch: Touch = {
    campaign: utm.utm_campaign,
    ...(utm.utm_source ? { source: utm.utm_source } : {}),
    ...(utm.utm_medium ? { medium: utm.utm_medium } : {}),
    at: now.toISOString(),
  };
  const same = previous?.last.campaign === touch.campaign && previous?.last.source === touch.source;
  const last = same && previous ? previous.last : touch;
  const first = kept?.first ?? (previous && fresh(previous.last) ? previous.last : touch);
  return { first, last };
}

function read(): Journey | null {
  try {
    const data = JSON.parse(
      window.localStorage.getItem(ATTRIBUTION_KEY) ?? "null",
    ) as Journey | null;
    return data?.first?.at && data.last?.at ? data : null;
  } catch {
    return null;
  }
}

/** Call on page load and whenever consent changes. */
export function syncAttribution() {
  if (typeof window === "undefined") return;
  try {
    if (!hasCurrentNoticeConsent("analytics")) {
      window.localStorage.removeItem(ATTRIBUTION_KEY);
      return;
    }
    const next = nextJourney(read(), currentUtm());
    if (next) window.localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(next));
    else window.localStorage.removeItem(ATTRIBUTION_KEY);
  } catch {
    /* storage can be blocked; attribution is best effort */
  }
}

/** Fire-and-forget, once, after a new profile is created. */
export async function recordSignupAttribution() {
  if (typeof window === "undefined" || !hasCurrentNoticeConsent("analytics")) return;
  syncAttribution();
  const journey = read();
  if (!journey) return;
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { error } = await (supabase as unknown as SupabaseClient).rpc(
      "record_signup_attribution",
      {
        p_first: journey.first,
        p_last: journey.last,
      },
    );
    if (!error) window.localStorage.removeItem(ATTRIBUTION_KEY);
  } catch {
    /* never blocks sign-up */
  }
}
