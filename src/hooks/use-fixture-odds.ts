import { useEffect, useRef, useState } from "react";

import type { FixtureOdds } from "@/lib/odds/fair";
import { fetchFixtureOdds } from "@/lib/odds/fixture-odds.functions";

const BATCH = 30;

/** Odds for the matches on screen, asked for once each. A match without odds is simply missing from the map. */
export function useFixtureOdds(ids: readonly string[]): Record<string, FixtureOdds> {
  const [odds, setOdds] = useState<Record<string, FixtureOdds>>({});
  const asked = useRef(new Set<string>());
  const key = ids.join(",");
  useEffect(() => {
    const wanted = key.split(",").filter((id) => id && !asked.current.has(id));
    if (!wanted.length) return;
    wanted.forEach((id) => asked.current.add(id));
    for (let i = 0; i < wanted.length; i += BATCH) {
      const batch = wanted.slice(i, i + BATCH);
      fetchFixtureOdds({ data: { fixtureIds: batch } })
        .then((next) => setOdds((all) => ({ ...all, ...next })))
        .catch((error: unknown) => {
          console.warn("odds unavailable", error);
          batch.forEach((id) => asked.current.delete(id));
        });
    }
  }, [key]);
  return odds;
}
