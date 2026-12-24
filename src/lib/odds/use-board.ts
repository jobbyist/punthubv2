import { useEffect, useSyncExternalStore } from "react";

import { fetchPrices, type FixturePriceBoard } from "./prices";

/**
 * Odds for one match on a page full of cards. Cards that appear together share one request; a price is asked for again
 * once it is five minutes old. `undefined` while loading, `null` when the match has no odds.
 */
type Entry = { board: FixturePriceBoard | null; at: number };
const store = new Map<string, Entry>();
const waiting = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
const MAX_AGE = 5 * 60_000;
const BATCH = 100;

function flush() {
  timer = undefined;
  const ids = [...waiting];
  waiting.clear();
  for (let i = 0; i < ids.length; i += BATCH) {
    const batch = ids.slice(i, i + BATCH);
    fetchPrices(batch)
      .catch((error: unknown) => {
        console.warn("prices unavailable", error);
        return {} as Record<string, FixturePriceBoard>;
      })
      .then((boards) => {
        for (const id of batch) store.set(id, { board: boards[id] ?? null, at: Date.now() });
        listeners.forEach((l) => l());
      });
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function useBoard(fixtureId: string | null): FixturePriceBoard | null | undefined {
  useEffect(() => {
    if (!fixtureId) return;
    const have = store.get(fixtureId);
    if (have && Date.now() - have.at < MAX_AGE) return;
    waiting.add(fixtureId);
    timer ??= setTimeout(flush, 30);
  }, [fixtureId]);
  return useSyncExternalStore(
    subscribe,
    () => (fixtureId ? store.get(fixtureId)?.board : null),
    () => undefined,
  );
}
