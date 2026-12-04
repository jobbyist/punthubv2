import type { SupabaseClient } from "@supabase/supabase-js";

import { restrictedMembers, type PlayRow } from "./audience";
import { allRows } from "./pages";

/** Throws when it cannot tell, so a failed read never lets a promotion through. */
export async function playRestrictedMembers(
  db: SupabaseClient,
  userId?: string,
): Promise<Set<string>> {
  const rows = await allRows<PlayRow>((from, to) => {
    let query = db.from("responsible_play_restrictions").select("user_id, status");
    if (userId) query = query.eq("user_id", userId);
    return query.order("id").range(from, to);
  });
  return restrictedMembers(rows);
}
