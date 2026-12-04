import { useEffect, useState } from "react";

import { useSession } from "@/components/session";
import { getPuntAiStatus } from "@/lib/punt-ai-member.functions";

// One request is shared by every card on the page; it is asked again after a minute.
let cached: { at: number; value: Promise<boolean> } | null = null;

function status(): Promise<boolean> {
  if (!cached || Date.now() - cached.at > 60_000)
    cached = {
      at: Date.now(),
      value: getPuntAiStatus()
        .then((s) => s.enabled)
        .catch(() => {
          cached = null;
          return false;
        }),
    };
  return cached.value;
}

/** Whether to show PUNT AI entry points: switched on, or an admin testing it. */
export function usePuntAiAvailable(): boolean {
  return usePuntAiAvailability() === true;
}

/** Null until the switch has been read, so a page never claims PUNT AI is off while it is still asking. */
export function usePuntAiAvailability(): boolean | null {
  const { isAdmin } = useSession();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void status().then((value) => live && setEnabled(value));
    return () => {
      live = false;
    };
  }, []);
  return isAdmin ? true : enabled;
}
