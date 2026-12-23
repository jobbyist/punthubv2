import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";

/** Fantasy Arena functions are typed here, not from the generated types, so every call goes through one place. */
export async function arenaRpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as unknown as SupabaseClient).rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export type ArenaAccess = "loading" | "guest" | "closed" | "open";

/**
 * Whether to show the Arena or its landing page. This only chooses what to draw: the database checks access again
 * in every Arena function. Any failure counts as closed.
 */
export function useArenaAccess(): ArenaAccess {
  const { loading, profile } = useSession();
  const userId = profile?.id;
  const [checked, setChecked] = useState<{ userId: string; open: boolean } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    arenaRpc<{ can_play: boolean }>("fantasy_my_access")
      .then((r) => live && setChecked({ userId, open: r.can_play === true }))
      .catch(() => live && setChecked({ userId, open: false }));
    return () => {
      live = false;
    };
  }, [userId]);
  if (loading) return "loading";
  if (!userId) return "guest";
  if (checked?.userId !== userId) return "loading";
  return checked.open ? "open" : "closed";
}

export interface ArenaAccessAdmin {
  open: boolean;
  weekly_predictors: number;
  waiting: number;
  members: {
    user_id: string;
    username: string;
    display_name: string;
    added_at: string;
    can_play: boolean;
  }[];
}

/** The owner's launch gate: open to everyone only from this many weekly active predictors (23 Dec 2026). */
export const ARENA_LAUNCH_TARGET = 250;
