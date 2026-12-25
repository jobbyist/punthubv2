import { useCallback, useEffect, useState } from "react";

import { BETSLIP_STORAGE_KEY, readPicks, type SlipPick } from "@/lib/slips/builder-state";

const EVENT = "puntr:betslip";

/** The slip being built, shared by every open builder on the page and kept on this device. */
export function useBetslip() {
  const [picks, setPicks] = useState<SlipPick[]>([]);
  useEffect(() => {
    const read = () => {
      try {
        setPicks(readPicks(window.localStorage.getItem(BETSLIP_STORAGE_KEY), Date.now()));
      } catch {
        /* Private mode: the slip lives in memory only. */
      }
    };
    read();
    window.addEventListener(EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, []);
  const update = useCallback((next: SlipPick[]) => {
    setPicks(next);
    try {
      if (next.length) window.localStorage.setItem(BETSLIP_STORAGE_KEY, JSON.stringify(next));
      else window.localStorage.removeItem(BETSLIP_STORAGE_KEY);
      window.dispatchEvent(new Event(EVENT));
    } catch {
      /* As above. */
    }
  }, []);
  return [picks, update] as const;
}
