/**
 * Following members (AI profiles included). Counts are public through member_follow_counts; who follows whom is
 * private: a member can only read their own follow rows (RLS). Following sends no alerts.
 */
import { supabase } from "@/integrations/supabase/client";

/** Fired on window after the signed-in member follows or unfollows someone. */
export const FOLLOWS_CHANGED_EVENT = "puntr:follows-changed";

export type FollowCounts = { followers: number; following: number };

export async function fetchFollowCounts(userId: string): Promise<FollowCounts> {
  const { data, error } = await supabase.rpc("member_follow_counts", { p_user_id: userId });
  if (error) throw error;
  const row = (data ?? [])[0];
  return { followers: Number(row?.followers ?? 0), following: Number(row?.following ?? 0) };
}

/** Ids the signed-in member follows (RLS limits the read to their own rows). */
export async function fetchFollowingIds(followerId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("member_follows")
    .select("followee_id")
    .eq("follower_id", followerId)
    .eq("status", "active")
    .limit(500);
  if (error) throw error;
  return (data ?? []).map((r) => r.followee_id);
}

/** "pending" is a request the other member has not answered yet (they approve followers first). */
export type FollowState = "none" | "active" | "pending";

export async function followState(followerId: string, followeeId: string): Promise<FollowState> {
  const { data, error } = await supabase
    .from("member_follows")
    .select("status")
    .eq("follower_id", followerId)
    .eq("followee_id", followeeId)
    .maybeSingle();
  if (error) throw error;
  return data ? (data.status === "pending" ? "pending" : "active") : "none";
}

export async function isFollowing(followerId: string, followeeId: string): Promise<boolean> {
  return (await followState(followerId, followeeId)) === "active";
}

/** Does this member approve followers first? Public, so the button can say "Request to follow". */
export async function followRequiresApproval(userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("follow_requires_approval", { p_user: userId });
  if (error) throw error;
  return data === true;
}

export type FollowError = "limit" | "generic";

/** Error codes from the database, mapped to the copy the button shows. */
export function followErrorCode(message: string | undefined): FollowError {
  return message?.includes("follow_limit") ? "limit" : "generic";
}

export async function setFollowing(
  followerId: string,
  followeeId: string,
  follow: boolean,
): Promise<void> {
  const { error } = follow
    ? await supabase
        .from("member_follows")
        .upsert(
          { follower_id: followerId, followee_id: followeeId },
          { onConflict: "follower_id,followee_id", ignoreDuplicates: true },
        )
    : await supabase
        .from("member_follows")
        .delete()
        .eq("follower_id", followerId)
        .eq("followee_id", followeeId);
  if (error) throw new Error(error.message);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(FOLLOWS_CHANGED_EVENT));
}
