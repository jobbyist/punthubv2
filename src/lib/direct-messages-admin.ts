/**
 * Admin > Messages. Every call is a database function that checks for an admin and writes to the admin log.
 * Admins see reported messages and counts, never other conversations.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import type { DmReportReason } from "@/lib/direct-messages";

const db = supabase as unknown as SupabaseClient;

/** The pauses the database accepts, in days. */
export const DM_PAUSE_DAYS = [7, 30, 90] as const;
export type DmPauseDays = (typeof DM_PAUSE_DAYS)[number];

export interface DmAdminOverview {
  enabled: boolean;
  open_reports: number;
  opted_in: number;
  active_chats_7d: number;
  messages_7d: number;
  paused: { user_id: string; username: string; until: string }[];
}

export interface DmAdminReport {
  id: string;
  reason: DmReportReason;
  note: string | null;
  snapshot: string;
  created_at: string;
  resolved_at: string | null;
  outcome: "no_action" | "paused" | null;
  resolved_by_username: string | null;
  reported_id: string | null;
  reported_username: string | null;
  reporter_username: string | null;
  reported_paused_until: string | null;
  reporters_30d: number;
}

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const fetchDmOverview = () => call<DmAdminOverview>("admin_dm_overview");
export const fetchDmReports = (open: boolean) =>
  call<DmAdminReport[] | null>("admin_dm_reports", { p_open: open }).then((r) => r ?? []);
/** Days 0 closes the report with no action. */
export const resolveDmReport = (id: string, days: 0 | DmPauseDays) =>
  call<null>("admin_dm_resolve", { p_report: id, p_days: days });
export const liftDmPause = (userId: string) =>
  call<string | null>("admin_dm_set_pause", { p_user: userId, p_days: 0 });
export const setDmEnabled = (on: boolean) => call<boolean>("admin_dm_set_enabled", { p_on: on });
