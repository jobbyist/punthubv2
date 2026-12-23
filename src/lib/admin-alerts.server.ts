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

/** Inserts the alert; a repeat of an open or hand-dismissed alert does nothing. Returns true when it is shown (new or re-opened). */
export async function raiseAdminAlert(a: AdminAlert): Promise<boolean> {
  const { error } = await (await db()).from("admin_notifications").insert({
    kind: a.kind,
    dedupe_key: a.key,
    title: a.title,
    body: a.body,
    severity: a.severity ?? "warning",
    target_tab: a.tab ?? null,
  });
  if (error?.code === "23505") {
    // Same key raised before. If the system cleared it (nobody dismissed it) and the problem is back, re-open it;
    // an alert an admin dismissed by hand stays dismissed.
    const { data } = await (
      await db()
    )
      .from("admin_notifications")
      .update({ done_at: null, title: a.title, body: a.body, severity: a.severity ?? "warning" })
      .eq("dedupe_key", a.key)
      .not("done_at", "is", null)
      .is("done_by", null)
      .select("id");
    return (data ?? []).length > 0;
  }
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
