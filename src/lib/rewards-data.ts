import { triggerSuccessFeedback } from "@/lib/interaction-feedback";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { sharedRead } from "@/lib/shared-read";
import {
  countWeekAwards,
  currentStreak,
  weekStartSast,
  type WeekProgress,
} from "@/lib/puntpoints-week";

export type Redemption = Tables<"redemptions"> & { reward: { title: string; kind: string } | null };

/** Site-wide switches, the same for everyone. Parts of a page asking at the same moment share one request. */
export const fetchRewardsStatus = (): Promise<{ points: boolean; rewards: boolean }> =>
  sharedRead("rewards-status", async () => {
    const { data } = await supabase.rpc("rewards_status");
    const row = data?.[0];
    return { points: !!row?.points_enabled, rewards: !!row?.rewards_enabled };
  });

export async function fetchBalance(): Promise<number> {
  const { data, error } = await supabase.rpc("my_puntpoints");
  if (error) throw error;
  return data ?? 0;
}

export async function fetchRules() {
  const { data, error } = await supabase.rpc("point_rules_public");
  if (error) throw error;
  return data ?? [];
}

export async function fetchRewards() {
  const { data, error } = await supabase.rpc("list_rewards");
  if (error) throw error;
  return data ?? [];
}

export interface CatalogueReward {
  id: string;
  code: string;
  title: string;
  description: string | null;
  kind: string;
  category: string | null;
  points_cost: number;
  face_value_cents: number | null;
  sponsor: string | null;
  funded_by: string;
  sponsor_url: string | null;
  fulfilment: string;
  terms: string | null;
  in_stock: boolean;
  available: boolean;
  available_from: string;
}

/** Public catalogue preview (signed in or not), with whether each reward can be redeemed yet. */
export async function fetchCatalogue(): Promise<CatalogueReward[]> {
  const { data, error } = await supabase.rpc("rewards_catalogue");
  if (error) throw error;
  return (data ?? []) as CatalogueReward[];
}

/**
 * One member's own entries, newest first. The member filter is needed even though row security limits members to
 * their own rows: admins may read every row, so without it an admin's history shows everyone's points.
 */
export async function fetchHistory(userId: string, limit = 20) {
  const { data, error, count } = await supabase
    .from("puntpoints_ledger")
    .select("id, kind, rule_code, points, reason, created_at", { count: "exact" })
    .eq("user_id", userId)
    .order("seq", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return { rows: data ?? [], total: count ?? 0 };
}

export async function fetchRedemptions(userId: string): Promise<Redemption[]> {
  const { data, error } = await supabase
    .from("redemptions")
    .select("*, reward:rewards(title, kind)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []) as unknown as Redemption[];
}

export async function fetchReferralOverview() {
  const { data } = await supabase.rpc("my_referral_overview");
  return (
    data?.[0] ?? {
      signed_up: 0,
      qualified: 0,
      pending: 0,
      vested: 0,
      reversed: 0,
      next_threshold: null,
      next_title: null,
    }
  );
}

export const POINTS_CHANGED = "puntr:points-changed";
export const notifyPointsChanged = () => {
  triggerSuccessFeedback();
  window.dispatchEvent(new Event(POINTS_CHANGED));
};

/**
 * The signed-in member's PuntPoints week: lock points and scoring picks since Monday 00:00 SAST (from their own ledger,
 * which row-level security limits to them) and their current streak of correct picks (from their latest 100 picks).
 */
export async function fetchWeekProgress(userId: string, now = new Date()): Promise<WeekProgress> {
  const [ledger, picks] = await Promise.all([
    supabase
      .from("puntpoints_ledger")
      .select("rule_code")
      .eq("user_id", userId)
      .eq("kind", "award")
      .in("rule_code", ["pick_locked", "pick_settled"])
      .gte("created_at", weekStartSast(now).toISOString()),
    supabase
      .from("predictions")
      .select("id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  if (ledger.error) throw ledger.error;
  if (picks.error) throw picks.error;
  const ids = (picks.data ?? []).map((p) => p.id);
  let streak = 0;
  if (ids.length > 0) {
    const { data, error } = await supabase
      .from("prediction_results")
      .select("prediction_id, result, settled_at")
      .in("prediction_id", ids);
    if (error) throw error;
    streak = currentStreak(data ?? []);
  }
  return { ...countWeekAwards(ledger.data ?? []), streak };
}
