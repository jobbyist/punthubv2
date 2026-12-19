import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { SITE } from "@/lib/referral";

/** The one live offer: "Refer 3 friends to the Festive League" (19 to 21 December 2026). */
export const REFERRAL_OFFER_KEY = "festive-2026-refer3";

/** Voucher brands a member can pick. Each needs copy under `offer.voucher.` in the leagues namespace. */
export const REFERRAL_OFFER_VOUCHERS = ["ott", "takealot", "mrd"] as const;
export type ReferralOfferVoucher = (typeof REFERRAL_OFFER_VOUCHERS)[number];

export type ReferralOfferStatus = "none" | "open" | "closed" | "unlocked" | "sent" | "rejected";

export interface ReferralOffer {
  status: ReferralOfferStatus;
  key: string;
  count: number;
  target: number;
  starts_at: string;
  ends_at: string;
  reward_at: string;
  pro_months: number;
  voucher_value_cents: number;
  voucher_options: string[];
  league_id: string;
  league_code: string;
  ref_code: string | null;
  friends: { username: string; joined_at: string }[];
  choice: string | null;
  verified: boolean;
  pro_granted_at: string | null;
  pro_until: string | null;
  voucher_code: string | null;
}

const db = () => supabase as unknown as SupabaseClient;

export function isReferralOfferVoucher(v: unknown): v is ReferralOfferVoucher {
  return REFERRAL_OFFER_VOUCHERS.includes(v as ReferralOfferVoucher);
}

/** The member's personal Festive League link: the league invite plus their own (random) referral code. */
export function offerInviteUrl(leagueCode: string, refCode: string | null): string {
  const base = `${SITE}/l/${encodeURIComponent(leagueCode)}`;
  return refCode ? `${base}?ref=${encodeURIComponent(refCode)}` : base;
}

/** WhatsApp text: the link and the league only, never personal details. */
export function offerShareText(url: string): string {
  return `Join me in the Puntr Festive League (26 Dec to 7 Jan). Free, 18+, picks lock at kick-off. ${url}`;
}

/** Null when the member wasn't invited or the offer isn't announced. Quiet on any error. */
export async function loadReferralOffer(): Promise<ReferralOffer | null> {
  const { data, error } = await db().rpc("my_referral_offer", { p_offer: REFERRAL_OFFER_KEY });
  if (error || !data) return null;
  const offer = data as ReferralOffer;
  return offer.status === "none" ? null : offer;
}

export async function chooseReferralOfferVoucher(choice: ReferralOfferVoucher): Promise<string> {
  const { data, error } = await db().rpc("choose_referral_offer_voucher", {
    p_offer: REFERRAL_OFFER_KEY,
    p_choice: choice,
  });
  if (error) throw error;
  return String((data as { status?: string } | null)?.status ?? "error");
}

export interface AdminReferralOfferMember {
  user_id: string;
  username: string;
  count: number;
  friends: { username: string; joined_at: string; via: "link" | "signup" }[];
  unlocked_at: string | null;
  choice: string | null;
  chosen_at: string | null;
  verified_at: string | null;
  rejected_at: string | null;
  reject_reason: string | null;
  pro_granted_at: string | null;
  voucher_sent_at: string | null;
}

export interface AdminReferralOffer {
  offer: {
    key: string;
    title: string;
    starts_at: string;
    ends_at: string;
    reward_at: string;
    target: number;
    pro_months: number;
    announced_at: string | null;
    push_sent_at: string | null;
  };
  members: AdminReferralOfferMember[];
}

export async function adminLoadReferralOffer(): Promise<AdminReferralOffer | null> {
  const { data, error } = await db().rpc("admin_referral_offer", { p_offer: REFERRAL_OFFER_KEY });
  if (error) throw error;
  return (data as AdminReferralOffer | null) ?? null;
}

export async function adminReviewReferralOffer(
  userId: string,
  ok: boolean,
  reason?: string,
): Promise<void> {
  const { error } = await db().rpc("admin_referral_offer_review", {
    p_offer: REFERRAL_OFFER_KEY,
    p_user: userId,
    p_ok: ok,
    p_reason: reason ?? null,
  });
  if (error) throw error;
}

export async function adminSendReferralOfferVoucher(userId: string, code: string): Promise<string> {
  const { data, error } = await db().rpc("admin_referral_offer_send_voucher", {
    p_offer: REFERRAL_OFFER_KEY,
    p_user: userId,
    p_code: code,
  });
  if (error) throw error;
  return String((data as { status?: string } | null)?.status ?? "error");
}

export async function adminAddReferralOfferMember(username: string): Promise<string> {
  const { data, error } = await db().rpc("admin_referral_offer_add_member", {
    p_offer: REFERRAL_OFFER_KEY,
    p_username: username,
  });
  if (error) throw error;
  return String((data as { status?: string } | null)?.status ?? "error");
}
