/**
 * The prices members see and pick at. One source for every screen: the database function that also sets the odds when
 * a pick is locked, so the number on the button is the number on the record.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export type PriceSource = "market" | "puntr";

export interface FixturePriceBoard {
  /** Decimal odds keyed "1X2:home". */
  prices: Record<string, number>;
  /** Markets priced by Polymarket; everything else is Puntr's own price. */
  covers: string[];
  pricedAt: string;
}

const MAX_IDS = 100;

export async function fetchPrices(
  fixtureIds: string[],
): Promise<Record<string, FixturePriceBoard>> {
  const ids = [...new Set(fixtureIds)].slice(0, MAX_IDS);
  if (!ids.length) return {};
  const { data, error } = await supabase.rpc("fixture_prices", { p_fixture_ids: ids });
  if (error) throw error;
  return Object.fromEntries(
    (data ?? []).map((r) => [
      r.fixture_id,
      {
        prices: (r.prices ?? {}) as Record<string, number>,
        covers: r.covers ?? [],
        pricedAt: r.priced_at,
      },
    ]),
  );
}

export const priceOf = (
  board: FixturePriceBoard | null | undefined,
  market: string,
  selection: string,
): number | null => {
  const n = board?.prices[`${market}:${selection}`];
  return typeof n === "number" && n >= 1.01 ? n : null;
};

export const sourceOf = (board: FixturePriceBoard, market: string): PriceSource =>
  board.covers.includes(market) ? "market" : "puntr";

/** Home, draw and away chances in whole percentages that add up to 100, from the match-result prices. */
export function resultChances(board: FixturePriceBoard): [number, number, number] | null {
  const odds = (["home", "draw", "away"] as const).map((o) => priceOf(board, "1X2", o));
  if (odds.some((o) => o === null)) return null;
  const raw = odds.map((o) => 1 / (o as number));
  const total = raw.reduce((s, x) => s + x, 0);
  const home = Math.round((raw[0]! / total) * 100);
  const away = Math.round((raw[2]! / total) * 100);
  return [home, 100 - home - away, away];
}

/** Prices for some fixtures. `null` while loading; `{}` when they could not be read. */
export function usePrices(fixtureIds: string[]): {
  boards: Record<string, FixturePriceBoard> | null;
  refresh: () => Promise<Record<string, FixturePriceBoard>>;
} {
  const key = [...new Set(fixtureIds)].sort().join(",");
  const [boards, setBoards] = useState<Record<string, FixturePriceBoard> | null>(null);
  const current = useRef<string | null>(null);
  const refresh = useCallback(async () => {
    const next = await fetchPrices(key ? key.split(",") : []).catch((error: unknown) => {
      console.warn("prices unavailable", error);
      return {} as Record<string, FixturePriceBoard>;
    });
    // The new odds replace the ones on screen, unless the page has moved on to other matches since.
    if (current.current === key) setBoards(next);
    return next;
  }, [key]);
  useEffect(() => {
    current.current = key;
    void refresh();
    // Prices are rewritten every 15 minutes; a page left open keeps up.
    let last = Date.now();
    const keepUp = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 5 * 60_000) return;
      last = Date.now();
      void refresh();
    };
    const timer = window.setInterval(keepUp, 60_000);
    document.addEventListener("visibilitychange", keepUp);
    return () => {
      current.current = null;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", keepUp);
    };
  }, [key, refresh]);
  return { boards, refresh };
}
