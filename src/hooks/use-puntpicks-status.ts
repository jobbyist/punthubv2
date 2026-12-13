import { useEffect, useState } from "react";

import { useSession } from "@/components/session";
import { getPuntPicksStatus, type PuntPicksStatus } from "@/lib/puntpicks.functions";

// One request is shared by every entry point on the page; it is asked again after a minute.
let cached: { at: number; user: string; value: Promise<PuntPicksStatus> } | null = null;

function load(user: string): Promise<PuntPicksStatus> {
  if (!cached || cached.user !== user || Date.now() - cached.at > 60_000)
    cached = {
      at: Date.now(),
      user,
      value: getPuntPicksStatus().catch(() => {
        cached = null;
        return { state: "off" } as PuntPicksStatus;
      }),
    };
  return cached.value;
}

/** Null until known. Entry points render only for `ready`: switched on, 18+ attested and not on a break. */
export function usePuntPicksStatus(): PuntPicksStatus | null {
  const { user } = useSession();
  const [status, setStatus] = useState<PuntPicksStatus | null>(null);
  useEffect(() => {
    if (!user) {
      setStatus({ state: "signed_out" });
      return;
    }
    let live = true;
    void load(user.id).then((s) => live && setStatus(s));
    return () => {
      live = false;
    };
  }, [user]);
  return status;
}
