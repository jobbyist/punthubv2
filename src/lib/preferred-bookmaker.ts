/** The bookmaker a member says they use. A preference only: no links, registration or reward. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";
import { bookmakerBySlug } from "@/lib/bookmaker-directory";

const db = () => supabase as unknown as SupabaseClient;

let owner: string | null = null;
let value: string | null = null;
const listeners = new Set<() => void>();

function publish(next: string | null) {
  value = next;
  listeners.forEach((l) => l());
}

function load(userId: string) {
  if (owner === userId) return;
  owner = userId;
  publish(null);
  void db()
    .from("member_preferences")
    .select("preferred_bookmaker")
    .eq("user_id", userId)
    .maybeSingle()
    .then(({ data, error }) => {
      if (error) owner = null;
      else if (owner === userId)
        publish(
          (data as { preferred_bookmaker?: string | null } | null)?.preferred_bookmaker ?? null,
        );
    });
}

export function usePreferredBookmaker(userId: string | undefined): string | null {
  useEffect(() => {
    if (userId) load(userId);
  }, [userId]);
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => value,
    () => null,
  );
  return userId && owner === userId ? current : null;
}

export async function savePreferredBookmaker(
  userId: string,
  slug: string | null,
  surface: string,
): Promise<boolean> {
  if (slug !== null && !bookmakerBySlug(slug)) return false;
  const { error } = await db()
    .from("member_preferences")
    .upsert({ user_id: userId, preferred_bookmaker: slug }, { onConflict: "user_id" });
  if (error) return false;
  owner = userId;
  publish(slug);
  trackEvent("preferred_bookmaker_set", { bookmaker: slug ?? "none", surface });
  return true;
}
