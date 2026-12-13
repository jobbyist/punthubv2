import { useEffect, useState } from "react";

import { getPuntPicksPublic } from "@/lib/puntpicks.functions";

/** True only once PuntPicks is switched on (and PUNT AI is on). False while unknown, so no page over-claims. */
export function usePuntPicksPublic(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    void getPuntPicksPublic()
      .then((s) => live && setOn(s.enabled))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return on;
}
