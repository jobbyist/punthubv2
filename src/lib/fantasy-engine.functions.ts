import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { playArenaMatch } from "@/lib/fantasy-match";
import type { ArenaSport } from "@/lib/fantasy-rules";
import type { SimPlayer } from "@/lib/fantasy-simulation";

type Rpc = {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/**
 * Plays every match whose round has locked. Called by the Arena pages when the database says one is waiting, so there
 * is no scheduled job. The seed was fixed when the round was made and a result is stored once, so it does not matter
 * who calls this or how often. The caller learns only how many matches were played.
 */
export const runArenaEngine = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const member = context.supabase as unknown as Rpc;
    const access = await member.rpc("fantasy_my_access");
    if ((access.data as { can_play?: boolean } | null)?.can_play !== true) return { played: 0 };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as unknown as Rpc;
    const pending = await admin.rpc("fantasy_engine_pending");
    if (pending.error) throw new Error("The Arena could not read its matches.");
    const { players, fixtures } = pending.data as {
      players: SimPlayer[];
      fixtures: { id: string; home: string; away: string; seed: string; sport?: ArenaSport }[];
    };
    for (const f of fixtures) {
      const result = playArenaMatch(f.sport ?? "soccer", {
        seed: f.seed,
        home: f.home,
        away: f.away,
        players: players.filter((p) => p.club === f.home || p.club === f.away),
      });
      const saved = await admin.rpc("fantasy_engine_store", {
        p_fixture: f.id,
        p_home: result.home,
        p_away: result.away,
        p_events: result.events,
        p_engine: result.engine,
      });
      if (saved.error) throw new Error("The Arena could not save a match.");
    }
    return { played: fixtures.length };
  });
