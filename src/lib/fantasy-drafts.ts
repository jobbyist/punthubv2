import { supabase } from "@/integrations/supabase/client";

export type FantasySport = "soccer" | "rugby" | "basketball";
export type FantasyDraftFormat = "snake" | "salary_cap";

export interface FantasyDraftMember {
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  draft_position: number;
  autopick_enabled: boolean;
  queue_count: number;
  pick_queue: string[];
}

export interface FantasyDraft {
  id: string;
  league_id: string;
  sport: FantasySport;
  format: FantasyDraftFormat;
  status: "setup" | "scheduled" | "live" | "completed" | "cancelled";
  pick_seconds: number;
  scheduled_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface FantasyDraftRoom {
  draft: FantasyDraft | null;
  members: FantasyDraftMember[];
  schemaReady: boolean;
}

export async function fetchFantasyDraftRoom(leagueId: string): Promise<FantasyDraftRoom> {
  const client = supabase as any;
  const { data, error } = await client.rpc("get_fantasy_draft_room", { p_league: leagueId });
  if (!error) return { ...(data as Omit<FantasyDraftRoom, "schemaReady">), schemaReady: true };

  // Preview deployments can precede the separately reviewed Supabase migration.
  // Fall back to real league membership IDs so the UI can be inspected without fabricating members.
  const missingRpc = error.code === "PGRST202" || error.code === "42883" ||
    /get_fantasy_draft_room.*(not found|schema cache)|function .* does not exist/i.test(error.message ?? "");
  if (!missingRpc) throw error;

  const { data: rows, error: membersError } = await client
    .from("league_members")
    .select("user_id, joined_at")
    .eq("league_id", leagueId)
    .is("left_at", null)
    .order("joined_at", { ascending: true });
  if (membersError) throw membersError;

  return {
    draft: null,
    schemaReady: false,
    members: (rows ?? []).map((row: { user_id: string }, index: number) => ({
      user_id: row.user_id,
      username: "",
      display_name: `Member ${index + 1}`,
      avatar_url: null,
      draft_position: index + 1,
      autopick_enabled: true,
      queue_count: 0,
      pick_queue: [],
    })),
  };
}

export async function saveFantasyDraftSetup(input: {
  leagueId: string;
  sport: FantasySport;
  format: FantasyDraftFormat;
  pickSeconds: number;
  scheduledAt: string | null;
  order: string[];
}): Promise<string> {
  const client = supabase as any;
  const { data, error } = await client.rpc("save_fantasy_draft_setup", {
    p_league: input.leagueId,
    p_sport: input.sport,
    p_format: input.format,
    p_pick_seconds: input.pickSeconds,
    p_scheduled_at: input.scheduledAt,
    p_order: input.order,
  });
  if (error) throw error;
  return data as string;
}

export async function setFantasyDraftPreferences(input: {
  draftId: string;
  autopickEnabled: boolean;
  pickQueue?: string[];
}): Promise<void> {
  const client = supabase as any;
  const { error } = await client.rpc("set_fantasy_draft_preferences", {
    p_draft: input.draftId,
    p_autopick: input.autopickEnabled,
    p_queue: input.pickQueue ?? [],
  });
  if (error) throw error;
}
