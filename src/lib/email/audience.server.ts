import type { SupabaseClient } from "@supabase/supabase-js";

import { restrictedMembers, type PlayRow } from "./audience";

/** Throws when it cannot tell, so a failed read never lets a promotion through. */
export async function playRestrictedMembers(
  db: SupabaseClient,
  userId?: string,
): Promise<Set<string>> {
  let query = db.from("responsible_play_restrictions").select("user_id, status");
  if (userId) query = query.eq("user_id", userId);
  const { data, error } = await query.limit(5000);
  if (error) throw new Error(error.message);
  return restrictedMembers((data ?? []) as PlayRow[]);
}
