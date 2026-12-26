/**
 * Bookmaker match-result prices for the "Bookmakers" part of a match card. An advertisement, not Puntr's odds: picks
 * never use these. The database returns only complete, approved prices under six hours old (bookmaker_prices()), in
 * one request for the whole page, however many cards are on it.
 */
import { useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

/** Bookmakers with a place on match cards, in this order. Each shows only while it is a live partner. */
export const CARD_BOOKMAKERS = ["1xbet", "10bet"] as const;

export const PRICE_MAX_AGE_MS = 6 * 3_600_000;

export interface BookmakerPrice {
  home: number;
  draw: number;
  away: number;
  /** When Puntr read the price (ISO). */
  readAt: string;
}

/** Keyed "<fixture id>:<partner slug>". */
export type BookmakerPrices = Record<string, BookmakerPrice>;

export const priceKey = (fixtureId: string, slug: string) => `${fixtureId}:${slug}`;

export function parseBookmakerPrices(rows: unknown): BookmakerPrices {
  const out: BookmakerPrices = {};
  if (!Array.isArray(rows)) return out;
  for (const r of rows as Record<string, unknown>[]) {
    const p = (r["prices"] ?? {}) as Record<string, unknown>;
    const [home, draw, away] = [p["home"], p["draw"], p["away"]].map(Number) as [
      number,
      number,
      number,
    ];
    if (![home, draw, away].every((n) => Number.isFinite(n) && n >= 1.01)) continue;
    if (typeof r["fixture_id"] !== "string" || typeof r["partner_slug"] !== "string") continue;
    const readAt = String(r["read_at"]);
    if (Number.isNaN(Date.parse(readAt))) continue;
    out[priceKey(r["fixture_id"], r["partner_slug"])] = { home, draw, away, readAt };
  }
  return out;
}

/** The price while it is under six hours old. A page left open drops it by itself. */
export function freshPrice(price: BookmakerPrice | undefined, now: Date | null) {
  if (!price || !now) return null;
  const age = now.getTime() - Date.parse(price.readAt);
  return age >= -60_000 && age < PRICE_MAX_AGE_MS ? price : null;
}

const REFRESH_MS = 10 * 60_000;
const EMPTY: BookmakerPrices = {};
let prices: BookmakerPrices = EMPTY;
let loadedAt = 0;
let loading = false;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

async function load() {
  if (loading || Date.now() - loadedAt < REFRESH_MS) return;
  loading = true;
  try {
    // bookmaker_prices() arrives with migration 20261226040000; until then cards show links without prices.
    const { data, error } = await (supabase as unknown as SupabaseClient).rpc("bookmaker_prices");
    prices = error ? EMPTY : parseBookmakerPrices(data);
  } catch {
    prices = EMPTY;
  } finally {
    loadedAt = Date.now();
    loading = false;
    listeners.forEach((l) => l());
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  timer ??= setInterval(() => {
    if (document.visibilityState === "visible") void load();
  }, REFRESH_MS + 1000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

/** Every current bookmaker price, shared by all cards on the page. */
export function useBookmakerPrices(): BookmakerPrices {
  return useSyncExternalStore(
    subscribe,
    () => prices,
    () => EMPTY,
  );
}
