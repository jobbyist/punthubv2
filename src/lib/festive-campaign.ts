import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { fetchMyLeagues } from "@/lib/leagues-data";

export interface FestiveCampaign {
  name: string;
  invite_code: string;
  members: number;
  starts_at: string | null;
  ends_at: string | null;
  /** True only while an admin has the monthly giveaway open (after counsel approves it). */
  giveaway_open: boolean;
  prize_label: string | null;
  prize_value_cap_rand: number | null;
  min_picks: number | null;
  tier2_members: number | null;
  tier3_members: number | null;
}

let cached: { at: number; value: FestiveCampaign | null } | null = null;

/** The public Festive League and whether the giveaway is open. Null when no festive league is running. */
export async function loadFestiveCampaign(): Promise<FestiveCampaign | null> {
  if (cached && Date.now() - cached.at < 60_000) return cached.value;
  const { data, error } = await (supabase as unknown as SupabaseClient).rpc(
    "festive_campaign_public",
  );
  const row = !error && Array.isArray(data) ? (data[0] as FestiveCampaign | undefined) : undefined;
  const value = row ?? null;
  cached = { at: Date.now(), value };
  return value;
}

/** Whether the signed-in member is already in the league with this invite code. */
export async function isInLeague(code: string): Promise<boolean> {
  try {
    return (await fetchMyLeagues()).some((l) => l.invite_code === code);
  } catch {
    return false;
  }
}

export const festiveHref = (code: string) => `/l/${code}`;

/** Below this, the Festive League landing (/l/CODE) hides its member count: a small number reads as an empty room. */
export const FESTIVE_MEMBERS_SHOWN_FROM = 25;
/** The "how it works" lines on the Festive League landing: keys under leagues `invite.festive.<key>`. */
export const FESTIVE_STEPS = ["step1", "step2", "step3"] as const;
