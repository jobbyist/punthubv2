/**
 * Follow requests and Mini-League invitations. Every write goes through a database function that checks who may do
 * what (captains only, humans only, followed members only); the browser never decides. Copy: leagues.invitations.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;

/** Fired on window when an invitation or follow request is answered, so counts and lists refresh. */
export const INVITATIONS_CHANGED_EVENT = "puntr:invitations-changed";
const announce = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(INVITATIONS_CHANGED_EVENT));
};

export interface LeagueInvitation {
  id: string;
  league_id: string;
  league_name: string;
  inviter_username: string;
  inviter_avatar_url: string | null;
  members: number;
  invited_at: string;
}

export interface FollowRequest {
  follower_id: string;
  username: string;
  avatar_url: string | null;
  requested_at: string;
}

export interface Invitable {
  user_id: string;
  username: string;
  avatar_url: string | null;
}

export interface SentInvitation {
  id: string;
  invitee_username: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  invited_at: string;
}

/** Error codes the database functions raise. Copy lives at leagues.invitations.error.<code>. */
export const INVITATION_ERROR_CODES = [
  "not_following",
  "not_captain",
  "already_member",
  "already_invited",
  "recently_declined",
  "league_full",
  "limit_daily_invites",
  "limit_memberships",
  "public_league",
  "invitee_not_allowed",
  "league_not_found",
  "invitation_not_found",
] as const;
export type InvitationErrorCode = (typeof INVITATION_ERROR_CODES)[number];

/** The copy key for a database error; anything unknown shows the generic message. */
export function invitationErrorCode(message: string | undefined): InvitationErrorCode | "generic" {
  const found = INVITATION_ERROR_CODES.find((code) => message?.includes(code));
  return found ?? "generic";
}

async function rows<T>(name: string, args?: Record<string, unknown>): Promise<T[]> {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

export const fetchMyLeagueInvitations = () => rows<LeagueInvitation>("my_league_invitations");
export const fetchFollowRequests = () => rows<FollowRequest>("my_follow_requests");
export const fetchInvitable = (leagueId: string) =>
  rows<Invitable>("invitable_followees", { p_league: leagueId });
export const fetchSentInvitations = (leagueId: string) =>
  rows<SentInvitation>("league_invitations_sent", { p_league: leagueId });

export async function inviteToLeague(leagueId: string, inviteeId: string): Promise<void> {
  const { error } = await db.rpc("invite_to_league", { p_league: leagueId, p_invitee: inviteeId });
  if (error) throw new Error(error.message);
  announce();
}

/** Accepts or declines. Accepting joins the league with the same checks as the invite link. Returns the league id. */
export async function respondToInvitation(id: string, accept: boolean): Promise<string> {
  const { data, error } = await db.rpc("respond_league_invitation", { p_id: id, p_accept: accept });
  if (error) throw new Error(error.message);
  announce();
  return String(data);
}

export async function cancelInvitation(id: string): Promise<void> {
  const { error } = await db.rpc("cancel_league_invitation", { p_id: id });
  if (error) throw new Error(error.message);
  announce();
}

/** Accepts a follow request: the requester now follows you. Row-level security allows only pending to active. */
export async function acceptFollowRequest(followerId: string, myId: string): Promise<void> {
  const { error } = await db
    .from("member_follows")
    .update({ status: "active" })
    .eq("follower_id", followerId)
    .eq("followee_id", myId)
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  announce();
}

/** Declines a follow request by deleting it. The requester is not told. */
export async function declineFollowRequest(followerId: string, myId: string): Promise<void> {
  const { error } = await db
    .from("member_follows")
    .delete()
    .eq("follower_id", followerId)
    .eq("followee_id", myId)
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  announce();
}

export async function fetchApproveFollowers(userId: string): Promise<boolean> {
  const { data, error } = await db
    .from("member_follow_settings")
    .select("require_approval")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean((data as { require_approval?: boolean } | null)?.require_approval);
}

export async function setApproveFollowers(userId: string, on: boolean): Promise<void> {
  const { error } = await db
    .from("member_follow_settings")
    .upsert(
      { user_id: userId, require_approval: on, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  if (error) throw new Error(error.message);
}
