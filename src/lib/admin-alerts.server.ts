/**
 * Raises and clears in-admin alerts (admin_notifications, shown in the banner at the top of /admin through
 * Supabase Realtime). Server-only. Each alert has a unique dedupe key, so a repeat check never duplicates it.
 * Alerts carry operational facts only (match names, counts), never member data.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export interface AdminAlert {
  /** Short kind, for example "pfie_settlement_overdue". */
  kind: string;
  /** Unique per occurrence, for example `settlement-overdue:<fixtureId>`. */
  key: string;
  title: string;
  body: string;
  severity?: "info" | "warning" | "critical";
  /** Admin tab to open from the alert, for example "pfieLearning". */
  tab?: string;
}

async function db(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

/** Inserts the alert unless one with the same key was already raised. Returns true when it is new. */
export async function raiseAdminAlert(a: AdminAlert): Promise<boolean> {
  const { error } = await (await db()).from("admin_notifications").insert({
    kind: a.kind,
    dedupe_key: a.key,
    title: a.title,
    body: a.body,
    severity: a.severity ?? "warning",
    target_tab: a.tab ?? null,
  });
  if (error?.code === "23505") return false;
  if (error) throw error;
  return true;
}

/** Marks open alerts of a kind as done when their key is no longer in `stillOpenKeys`. Returns how many it cleared. */
export async function clearResolvedAlerts(kind: string, stillOpenKeys: string[]): Promise<number> {
  const client = await db();
  const { data, error } = await client
    .from("admin_notifications")
    .select("id, dedupe_key")
    .eq("kind", kind)
    .is("done_at", null);
  if (error) throw error;
  const open = new Set(stillOpenKeys);
  const ids = ((data ?? []) as { id: string; dedupe_key: string }[])
    .filter((r) => !open.has(r.dedupe_key))
    .map((r) => r.id);
  if (ids.length === 0) return 0;
  const { error: upErr } = await client
    .from("admin_notifications")
    .update({ done_at: new Date().toISOString() })
    .in("id", ids);
  if (upErr) throw upErr;
  return ids.length;
}
