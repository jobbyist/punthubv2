import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { ARENA_EXTRAS, type ArenaExtra } from "@/lib/arena-showcase";
import { ARENA_SPORTS, type ArenaSport } from "@/lib/fantasy-rules";

/** Fantasy Arena functions are typed here, not from the generated types, so every call goes through one place. */
export async function arenaRpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as unknown as SupabaseClient).rpc(fn, args);
  if (error) throw error;
  return data as T;
}

const ONLY_FOOTBALL: readonly ArenaSport[] = ["soccer"];

/**
 * The sports a new member could play now, for the public page. A slow or failed answer counts as none, so the page never
 * offers a sport that is closed.
 */
export const openArenaSports = (): Promise<readonly ArenaSport[]> =>
  openNow("fantasy_open_sports", ARENA_SPORTS);

/** Which of Story Mode, Face-Off and rare cards are open to members, for the public pages. The same rule: no answer means closed. */
export const openArenaExtras = (): Promise<readonly ArenaExtra[]> =>
  openNow("fantasy_open_extras", ARENA_EXTRAS);

async function openNow<T extends string>(fn: string, all: readonly T[]): Promise<readonly T[]> {
  try {
    const open = await Promise.race([
      arenaRpc<string[] | null>(fn),
      new Promise<null>((done) => setTimeout(() => done(null), 2500)),
    ]);
    return all.filter((key) => open?.includes(key));
  } catch {
    return [];
  }
}

/** Contests an admin can switch off. The database refuses new entries too. */
export interface ArenaContests {
  sprints: boolean;
  cups: boolean;
}
const EVERY_CONTEST: ArenaContests = { sprints: true, cups: true };
const UNKNOWN = { paused: false, sports: ONLY_FOOTBALL, everyone: false, contests: EVERY_CONTEST };

export type ArenaAccess = "loading" | "guest" | "closed" | "open";

/**
 * Whether to show the Arena or its landing page. This only chooses what to draw: the database checks access again
 * in every Arena function. Any failure counts as closed.
 */
export function useArenaStatus(): {
  access: ArenaAccess;
  /** Football is paused. */
  paused: boolean;
  /** The sports this member can open. Football is always one of them. */
  sports: readonly ArenaSport[];
  /** Open to every member, not only to the people who get in early. */
  everyone: boolean;
  contests: ArenaContests;
} {
  const { loading, profile } = useSession();
  const userId = profile?.id;
  const [checked, setChecked] = useState<{
    userId: string;
    open: boolean;
    paused: boolean;
    sports: readonly ArenaSport[];
    everyone: boolean;
    contests: ArenaContests;
  } | null>(null);
  const [openToAll, setOpenToAll] = useState(false);
  useEffect(() => {
    if (loading || userId) return;
    let live = true;
    // A guest only needs to know whether joining lets them play. Any failure keeps the "tell me" page.
    arenaRpc<boolean>("fantasy_is_open")
      .then((r) => live && setOpenToAll(r === true))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [loading, userId]);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    arenaRpc<{
      can_play: boolean;
      paused?: boolean;
      sports?: string[];
      everyone?: boolean;
      sprints?: boolean;
      cups?: boolean;
    }>("fantasy_my_access")
      .then(
        (r) =>
          live &&
          setChecked({
            userId,
            open: r.can_play === true,
            paused: r.paused === true,
            sports: ARENA_SPORTS.filter((s) => s === "soccer" || r.sports?.includes(s)),
            everyone: r.everyone === true,
            contests: { sprints: r.sprints !== false, cups: r.cups !== false },
          }),
      )
      .catch(() => live && setChecked({ userId, open: false, ...UNKNOWN }));
    return () => {
      live = false;
    };
  }, [userId]);
  if (loading) return { access: "loading", ...UNKNOWN };
  if (!userId) return { access: "guest", ...UNKNOWN, everyone: openToAll };
  if (checked?.userId !== userId) return { access: "loading", ...UNKNOWN };
  return {
    access: checked.open ? "open" : "closed",
    paused: checked.paused,
    sports: checked.sports,
    everyone: checked.everyone,
    contests: checked.contests,
  };
}

/** Members who get in early without being added by hand (owner, 25 Dec 2026). Each has a switch in Admin. */
export type ArenaGroup = "founding" | "ambassador" | "pro";

export interface ArenaAccessAdmin {
  /** Everyone who can open the Arena now, admins included. */
  can_play: number;
  groups: { key: ArenaGroup; on: boolean; members: number }[];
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
