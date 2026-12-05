/** Sign-up rules for accounts created after favourites became a required step. */
import { supabase } from "@/integrations/supabase/client";

export const REQUIRED_FAVOURITES_SINCE = "2026-12-05T14:00:00Z";

export function createdAfterRequirement(createdAt: string | null | undefined): boolean {
  return !!createdAt && Date.parse(createdAt) >= Date.parse(REQUIRED_FAVOURITES_SINCE);
}

/**
 * True when a new member has not yet saved the favourites step (saving it creates their preferences row). A
 * failed check never traps anyone.
 */
export async function needsOnboardingFavourites(userId: string, createdAt: string | undefined) {
  if (!createdAfterRequirement(createdAt)) return false;
  const { data, error } = await supabase
    .from("member_preferences")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  return !error && !data;
}
