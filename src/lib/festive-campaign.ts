import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/format";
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
  /** Retailers the winner can pick from (`ott`, `takealot`, `mrd`). */
  prize_options: string[] | null;
}

export const GIVEAWAY_RETAILERS = ["ott", "takealot", "mrd"] as const;
export type GiveawayRetailer = (typeof GIVEAWAY_RETAILERS)[number];

/** Retailer names joined for copy: "OTT, Takealot or Mr D" (en-ZA) or "OTT, Takealot of Mr D" (af). */
export function giveawayVoucherList(
  options: readonly string[] | null | undefined,
  label: (retailer: GiveawayRetailer) => string,
  locale: string,
): string {
  const known = (options?.length ? options : GIVEAWAY_RETAILERS).filter(
    (o): o is GiveawayRetailer => (GIVEAWAY_RETAILERS as readonly string[]).includes(o),
  );
  const names = (known.length ? known : [...GIVEAWAY_RETAILERS]).map(label);
  try {
    return new Intl.ListFormat(locale === "af" ? "af" : "en-ZA", { type: "disjunction" }).format(
      names,
    );
  } catch {
    return names.join(", ");
  }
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

/** Interpolation values for the giveaway copy: the voucher value and the retailers the winner picks from. */
export function giveawayCopyArgs(
  c: Pick<FestiveCampaign, "prize_value_cap_rand" | "prize_options">,
  t: (key: string) => string,
  locale: string,
): { cap: string; vouchers: string } {
  return {
    cap: money(c.prize_value_cap_rand ?? 250),
    vouchers: giveawayVoucherList(c.prize_options, (r) => t(`giveaway.retailer.${r}`), locale),
  };
}

/** The signed-in member's latest giveaway win (last 120 days), or null. Quiet on any error. */
export interface GiveawayWin {
  draw_id: string;
  month_start: string;
  value_rand: number;
  options: string[];
  choice: string | null;
  status: "pick" | "chosen" | "sent";
  voucher_code: string | null;
}

export function isGiveawayRetailer(v: unknown): v is GiveawayRetailer {
  return (GIVEAWAY_RETAILERS as readonly string[]).includes(v as string);
}

export async function loadGiveawayWin(): Promise<GiveawayWin | null> {
  const { data, error } = await (supabase as unknown as SupabaseClient).rpc("my_giveaway_win");
  if (error || !data) return null;
  return data as GiveawayWin;
}

export async function chooseGiveawayVoucher(
  drawId: string,
  choice: GiveawayRetailer,
): Promise<string> {
  const { data, error } = await (supabase as unknown as SupabaseClient).rpc(
    "choose_giveaway_voucher",
    { p_draw: drawId, p_choice: choice },
  );
  if (error) throw error;
  return String((data as { status?: string } | null)?.status ?? "error");
}

/** Admin: record the winner's pick (optional) and send the voucher code. Returns the RPC status. */
export async function adminSendGiveawayVoucher(
  drawId: string,
  code: string,
  choice: GiveawayRetailer | null,
): Promise<string> {
  const { data, error } = await (supabase as unknown as SupabaseClient).rpc(
    "admin_giveaway_send_voucher",
    { p_draw: drawId, p_code: code, p_choice: choice },
  );
  if (error) throw error;
  return String((data as { status?: string } | null)?.status ?? "error");
}
