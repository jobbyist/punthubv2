/** The signed-in member's recent picks by match, loaded once and shared by every card on the page. */
import { useEffect, useSyncExternalStore } from "react";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";

export type MyPick = {
  id: string;
  market: string;
  selection: string;
  odds: number;
  result: "won" | "lost" | "void" | null;
};
export type MyPicks = Readonly<Record<string, readonly MyPick[]>>;

/** Picks older than this belong to matches no list shows any more. */
const DAYS = 45;
const EMPTY: MyPicks = {};
let owner: string | null = null;
let value: MyPicks = EMPTY;
/** The first read for this member has finished (also when it failed, so nothing waits on it for ever). */
let ready = false;
let loading: Promise<void> | null = null;
let listeners: readonly (() => void)[] = [];
const emit = () => listeners.forEach((l) => l());

type Raw = {
  id: string;
  fixture_id: string;
  market: string;
  selection: string;
  odds: number | string;
  prediction_results: { result: string | null } | { result: string | null }[] | null;
};

export function groupPicks(rows: readonly Raw[]): MyPicks {
  const out: Record<string, MyPick[]> = {};
  for (const r of rows) {
    const settled = Array.isArray(r.prediction_results)
      ? r.prediction_results[0]
      : r.prediction_results;
    const result = settled?.result;
    (out[r.fixture_id] ??= []).push({
      id: r.id,
      market: r.market,
      selection: r.selection,
      odds: Number(r.odds),
      result: result === "won" || result === "lost" || result === "void" ? result : null,
    });
  }
  return out;
}

async function load(userId: string) {
  const { data, error } = await supabase
    .from("predictions")
    .select("id, fixture_id, market, selection, odds, prediction_results(result)")
    .eq("user_id", userId)
    .gte("created_at", new Date(Date.now() - DAYS * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(500);
  if (owner !== userId) return;
  if (error) {
    console.warn("own picks unavailable", error.message);
    ready = true;
    emit();
    return;
  }
  ready = true;
  value = groupPicks((data ?? []) as unknown as Raw[]);
  emit();
}

function refresh() {
  const id = owner;
  if (!id) return;
  loading ??= load(id).finally(() => {
    loading = null;
  });
}

if (typeof window !== "undefined") window.addEventListener("puntr:pick-posted", refresh);

const subscribe = (l: () => void) => {
  listeners = [...listeners, l];
  return () => {
    listeners = listeners.filter((x) => x !== l);
  };
};

export function useMyPicks(): MyPicks {
  const { user } = useSession();
  const id = user?.id ?? null;
  useEffect(() => {
    if (owner === id) return;
    owner = id;
    value = EMPTY;
    ready = false;
    loading = null;
    emit();
    refresh();
  }, [id]);
  return useSyncExternalStore(
    subscribe,
    () => value,
    () => EMPTY,
  );
}

/** False until the picks behind `useMyPicks` have been read once. Use it next to `useMyPicks`. */
export function useMyPicksReady(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => ready,
    () => false,
  );
}

/** The pick to show on a card: the match result one first, then the newest. */
export const mainPick = (picks: readonly MyPick[] | undefined): MyPick | null =>
  picks?.find((p) => p.market === "1X2") ?? picks?.[0] ?? null;

/** How a pick stands on a score, for markets a score can answer. Null for a market we can't read from it. */
export function standing(
  p: Pick<MyPick, "market" | "selection">,
  home: number,
  away: number,
): boolean | null {
  const result = home > away ? "home" : home < away ? "away" : "draw";
  switch (p.market) {
    case "1X2":
      return p.selection === result;
    case "DC":
      return (
        { "1X": result !== "away", X2: result !== "home", "12": result !== "draw" }[p.selection] ??
        null
      );
    case "OU25":
      return p.selection === "over" ? home + away > 2 : home + away < 3;
    case "BTTS":
      return (home > 0 && away > 0) === (p.selection === "yes");
    default:
      return null;
  }
}
