/**
 * Direct messages (DMs). Every write goes through a database function that checks who may talk to whom (both opted in,
 * human, 18+, not blocked, not on a break), the content rules and the rate limits; the browser never decides.
 * Copy lives in the "messages" namespace.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;

/** Same rule as the database: 1 to 1000 characters. */
export const DM_MAX_CHARS = 1000;
/** Shown until the server answers; the real value is `dm_retention_days`. */
export const DM_RETENTION_DAYS = 90;
/** How often an open conversation looks for new messages, in milliseconds. */
export const DM_POLL_MS = 8000;
/** Fired on window when a message is sent, read or removed, so lists and counts refresh. */
export const DM_CHANGED_EVENT = "puntr:dm-changed";
const announce = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(DM_CHANGED_EVENT));
};

/** What `dm_can_message` answers. Only "ok" shows the message box. */
export type DmStatus = "ok" | "disabled" | "not_allowed" | "my_setting_off" | "unavailable";

export interface DmThread {
  thread_id: string;
  other_id: string;
  other_username: string;
  other_avatar_url: string | null;
  last_body: string;
  last_at: string;
  last_from_me: boolean;
  unread: boolean;
  muted: boolean;
  status: DmStatus;
}

export interface DmThreadInfo {
  other_id: string;
  other_username: string;
  other_avatar_url: string | null;
  muted: boolean;
  status: DmStatus;
}

export interface DmMessage {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  mine: boolean;
}

export interface DmBlock {
  user_id: string;
  username: string;
  avatar_url: string | null;
  blocked_at: string;
}

export interface DmSettings {
  allow_pro_tipster: boolean;
  allow_league: boolean;
}

export const DM_REPORT_REASONS = ["abuse", "spam", "promotion", "personal_info", "other"] as const;
export type DmReportReason = (typeof DM_REPORT_REASONS)[number];

/** Error codes the database raises. Copy lives at messages.error.<code>. */
export const DM_ERROR_CODES = [
  "dm_not_signed_in",
  "dm_disabled",
  "dm_empty",
  "dm_too_long",
  "dm_not_allowed",
  "dm_unavailable",
  "dm_my_setting_off",
  "dm_limit_hour",
  "dm_limit_thread",
  "dm_limit_new_threads",
  "dm_duplicate",
  "dm_blocked_links",
  "dm_blocked_contact",
  "dm_blocked_partner",
  "dm_blocked_promo",
  "dm_not_found",
] as const;
export type DmErrorCode = (typeof DM_ERROR_CODES)[number];

/** The copy key suffix for a database error; anything unknown shows the generic message. */
export function dmErrorCode(message: string | undefined): DmErrorCode | "generic" {
  return DM_ERROR_CODES.find((code) => message?.includes(code)) ?? "generic";
}

/** Can the member send a message? Checked on the screen too, so the box only shows when it can work. */
export function canSendDm(status: DmStatus | undefined): boolean {
  return status === "ok";
}

/** Counts what is left of the 1000-character limit; never below zero. */
export function charsLeft(text: string, max = DM_MAX_CHARS): number {
  return Math.max(0, max - text.length);
}

/** One-line preview for the conversation list. */
export function previewText(body: string, fromMe: boolean, youLabel: string, max = 80): string {
  const flat = body.replace(/\s+/g, " ").trim();
  const clipped = flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
  return fromMe ? `${youLabel}: ${clipped}` : clipped;
}

const CLOCK = new Intl.DateTimeFormat("en-ZA", {
  timeZone: "Africa/Johannesburg",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
/** "19:21" in South African time. Chats leave out the zone that match times carry. */
export const chatTime = (iso: string): string => CLOCK.format(new Date(iso));

/** How many messages `dm_thread_messages` returns at a time. */
export const DM_PAGE_SIZE = 50;
/** The most messages checked at once when looking for deleted ones. */
export const DM_LIVE_CHECK = 1000;

/**
 * Joins the newest page onto what is already on screen, so earlier messages the member opened stay there. If the page
 * is full and shares nothing with the screen, messages were missed in between: start again from the page.
 */
export function mergeNewest(
  shown: DmMessage[] | null,
  page: DmMessage[],
): { messages: DmMessage[]; restarted: boolean } {
  const ids = new Set(page.map((m) => m.id));
  const overlaps = (shown ?? []).some((m) => ids.has(m.id));
  const first = page[0];
  if (!shown?.length || !first || (page.length >= DM_PAGE_SIZE && !overlaps)) {
    return { messages: page, restarted: true };
  }
  const start = Date.parse(first.created_at);
  // A short page is the whole conversation, so anything else on screen has been deleted.
  const earlier =
    page.length < DM_PAGE_SIZE
      ? []
      : shown.filter((m) => !ids.has(m.id) && Date.parse(m.created_at) < start);
  return { messages: [...earlier, ...page], restarted: false };
}

/** Takes away earlier messages that are no longer in the database, because their sender deleted them. */
export function dropDeleted(
  shown: DmMessage[],
  live: ReadonlyArray<{ id: string; created_at: string }>,
): DmMessage[] {
  const ids = new Set(live.map((m) => m.id));
  const last = live.at(-1);
  // A full answer may stop early: only judge messages up to the last one it covers.
  const until =
    live.length >= DM_LIVE_CHECK && last ? Date.parse(last.created_at) : Number.POSITIVE_INFINITY;
  return shown.filter((m) => ids.has(m.id) || Date.parse(m.created_at) > until);
}

async function rows<T>(name: string, args?: Record<string, unknown>): Promise<T[]> {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

async function call(name: string, args?: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(error.message);
  announce();
  return data;
}

export interface DmPlatformStatus {
  enabled: boolean;
  retentionDays: number;
}

export async function fetchDmPlatformStatus(): Promise<DmPlatformStatus> {
  const { data, error } = await db.rpc("dm_status");
  const row = (error ? null : data) as { enabled?: boolean; retention_days?: number } | null;
  return {
    enabled: Boolean(row?.enabled),
    retentionDays: Number(row?.retention_days) || DM_RETENTION_DAYS,
  };
}

export async function fetchDmEnabled(): Promise<boolean> {
  return (await fetchDmPlatformStatus()).enabled;
}

export async function fetchDmStatus(userId: string): Promise<DmStatus> {
  const { data, error } = await db.rpc("dm_can_message", { p_user: userId });
  if (error) return "unavailable";
  return (data as DmStatus) ?? "unavailable";
}

export const fetchThreads = () => rows<DmThread>("dm_my_threads");

export async function fetchThreadInfo(threadId: string): Promise<DmThreadInfo | null> {
  return (await rows<DmThreadInfo>("dm_thread_info", { p_thread: threadId }))[0] ?? null;
}

export const fetchMessages = (threadId: string, before?: string) =>
  rows<DmMessage>("dm_thread_messages", { p_thread: threadId, p_before: before ?? null });

/** Which messages from `since` up to (not including) `before` still exist. Row-level security limits it to the pair. */
export async function fetchLiveMessages(threadId: string, since: string, before: string) {
  const { data, error } = await db
    .from("dm_messages")
    .select("id, created_at")
    .eq("thread_id", threadId)
    .gte("created_at", since)
    .lt("created_at", before)
    .order("created_at", { ascending: true })
    .limit(DM_LIVE_CHECK);
  if (error) throw new Error(error.message);
  return (data ?? []) as Array<{ id: string; created_at: string }>;
}

export async function fetchThreadWith(userId: string): Promise<string | null> {
  const { data, error } = await db.rpc("dm_thread_with", { p_user: userId });
  if (error) return null;
  return (data as string | null) ?? null;
}

export async function fetchUnreadCount(): Promise<number> {
  const { data, error } = await db.rpc("dm_unread_count");
  return error ? 0 : Number(data ?? 0);
}

export async function sendDm(userId: string, body: string): Promise<string> {
  return String(await call("dm_send", { p_user: userId, p_body: body }));
}

export const markRead = (threadId: string) => call("dm_mark_read", { p_thread: threadId });
export const setMuted = (threadId: string, muted: boolean) =>
  call("dm_set_muted", { p_thread: threadId, p_muted: muted });
export const hideThread = (threadId: string) => call("dm_hide_thread", { p_thread: threadId });
export const deleteMessage = (messageId: string) =>
  call("dm_delete_message", { p_message: messageId });
export const blockMember = (userId: string) => call("dm_block", { p_user: userId });
export const unblockMember = (userId: string) => call("dm_unblock", { p_user: userId });
export const fetchBlocks = () => rows<DmBlock>("dm_my_blocks");
export const reportMessage = (messageId: string, reason: DmReportReason, note?: string) =>
  call("dm_report_message", {
    p_message: messageId,
    p_reason: reason,
    p_note: note?.trim() || null,
  });

export async function fetchDmSettings(userId: string): Promise<DmSettings> {
  const { data, error } = await db
    .from("dm_settings")
    .select("allow_pro_tipster, allow_league")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as Partial<DmSettings> | null;
  return {
    allow_pro_tipster: Boolean(row?.allow_pro_tipster),
    allow_league: Boolean(row?.allow_league),
  };
}

export const saveDmSettings = (s: DmSettings) =>
  call("dm_set_settings", { p_pro_tipster: s.allow_pro_tipster, p_league: s.allow_league });
