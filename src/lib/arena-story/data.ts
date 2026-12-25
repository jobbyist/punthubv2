import { useEffect, useState } from "react";

import { useSession } from "@/components/session";
import { arenaRpc } from "@/lib/fantasy-access";

import type { ArenaStat } from "./pack";

export interface StoryPlayerCard {
  slug: string;
  name: string;
  club: string;
  number?: number;
  /** A key in the season's own pictures. */
  art?: string;
  /** Why a locked player is locked, in the season's own words. */
  how?: string;
  open: boolean;
  stats?: Record<ArenaStat, number>;
  steps?: Partial<Record<ArenaStat, number>>;
}
export interface StoryEpisodeCard {
  id: string;
  number: number;
  title: string;
  full: boolean;
  finished: boolean;
  run: string | null;
  /** The finished full run whose comic book this is. */
  comic: string | null;
}
export interface StoryHome {
  season: {
    number: number;
    title: string;
    intro: string | null;
    next: { title: string; label?: string } | null;
    media: Record<string, string>;
  } | null;
  points: number;
  credits: number;
  full_price: number | null;
  /** Credits left in Puntr Pro's monthly allowance; used before the balance. */
  pro_left: number;
  squad: StoryPlayerCard[];
  unlocks: { kind: "episode" | "stamp" | "tile" | "player"; key: string }[];
  episodes: StoryEpisodeCard[];
}

export const STAT_STEPS = 5;
/** 40 points for the first step, 20 more for each one after. The database charges the same. */
export const stepCost = (steps: number) => (steps >= STAT_STEPS ? null : 40 + 20 * steps);

export interface PilotAccess {
  story: boolean;
  faceoff: boolean;
}
const OFF: PilotAccess = { story: false, faceoff: false };

/** Which pilot features to show. It only decides what to draw: the database checks every call again. */
export function usePilotAccess(): PilotAccess {
  const { profile } = useSession();
  const userId = profile?.id;
  const [state, setState] = useState<{ userId: string; access: PilotAccess } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    arenaRpc<PilotAccess>("fantasy_pilot_access")
      .then((a) => live && setState({ userId, access: a }))
      .catch(() => live && setState({ userId, access: OFF }));
    return () => {
      live = false;
    };
  }, [userId]);
  return state && state.userId === userId ? state.access : OFF;
}
