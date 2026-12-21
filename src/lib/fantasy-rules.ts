import { supabase } from "@/integrations/supabase/client";
import type { FantasySport } from "@/lib/fantasy-drafts";

export interface FantasyRulePreset {
  version: string;
  rosterSize: number;
  starters: number;
  bench: number;
  maxPerClub?: number;
  captainMultiplier?: number;
  viceCaptain?: boolean;
  freeTransfers?: number;
  transferBankLimit?: number;
  active?: number;
  positions?: string[];
  scoringStatus: "simulation_pending";
  positionsStatus?: "simulation_pending";
}

export const FANTASY_RULE_PRESETS: Record<FantasySport, FantasyRulePreset> = {
  soccer: {
    version: "soccer-2026.1", rosterSize: 15, starters: 11, bench: 4,
    maxPerClub: 3, captainMultiplier: 2, viceCaptain: true,
    freeTransfers: 1, transferBankLimit: 2, scoringStatus: "simulation_pending",
  },
  rugby: {
    version: "rugby-2026.1", rosterSize: 23, starters: 15, bench: 8,
    scoringStatus: "simulation_pending", positionsStatus: "simulation_pending",
  },
  basketball: {
    version: "basketball-2026.1", rosterSize: 13, starters: 10, bench: 3, active: 10,
    positions: ["PG", "SG", "G", "SF", "PF", "F", "C", "C", "UTIL", "UTIL"],
    scoringStatus: "simulation_pending",
  },
};

export interface FantasyLeagueRulesState {
  rules: { rules_version: string; rules: Record<string, unknown>; locked_at: string | null } | null;
  locked: boolean;
  can_edit: boolean;
  schemaReady: boolean;
}

export async function fetchFantasyLeagueRules(leagueId: string): Promise<FantasyLeagueRulesState> {
  const client = supabase as any;
  const { data, error } = await client.rpc("get_fantasy_league_rules", { p_league: leagueId });
  if (error) throw error;
  if (!data) throw new Error("Empty response from get_fantasy_league_rules");
  return { ...(data as Omit<FantasyLeagueRulesState, "schemaReady">), schemaReady: true };
}

export async function saveFantasyLeagueRules(leagueId: string, sport: FantasySport) {
  const client = supabase as any;
  const { data, error } = await client.rpc("save_fantasy_league_rules", {
    p_league: leagueId,
    p_sport: sport,
  });
  if (error) throw error;
  return data as { version: string; rules: Record<string, unknown>; locked: boolean };
}
