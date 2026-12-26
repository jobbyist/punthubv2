import draft from "@/lib/market/demo-article.json";
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

export interface Popup {
  id: string;
  title: string;
  message: string;
  target_url: string | null;
}

const db = () => supabase as unknown as SupabaseClient;

/** Current pop-ups this member has not seen. RLS limits rows to what they may see. Quiet on any error. */
export async function fetchPopups(userId: string): Promise<Popup[]> {
  // REVIEW ONLY
  if (typeof location !== "undefined" && location.search.includes("popup"))
    return [{ id: "demo", title: "Can you beat the market?", message: draft.pop, target_url: "/market-moves" }];
  const now = new Date().toISOString();
  const { data, error } = await db()
    .from("notifications")
    .select("id, title, message, target_url")
    .gt("popup_until", now)
    .lte("published_at", now)
    .or(`recipient_id.is.null,recipient_id.eq.${userId}`)
    .order("published_at", { ascending: false })
    .limit(10);
  if (error || !data?.length) return [];
  const { data: seen, error: seenError } = await db()
    .from("user_notifications")
    .select("notification_id")
    .eq("user_id", userId)
    .not("popup_seen_at", "is", null)
    .in(
      "notification_id",
      (data as Popup[]).map((n) => n.id),
    );
  if (seenError) return [];
  const done = new Set((seen as { notification_id: string }[]).map((s) => s.notification_id));
  return (data as Popup[]).filter((n) => !done.has(n.id)).slice(0, 3);
}

export async function markPopupSeen(userId: string, notificationId: string): Promise<void> {
  await db()
    .from("user_notifications")
    .upsert(
      { user_id: userId, notification_id: notificationId, popup_seen_at: new Date().toISOString() },
      { onConflict: "user_id,notification_id" },
    );
}
