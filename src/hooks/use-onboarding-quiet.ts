import type { SupabaseClient } from "@supabase/supabase-js";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { forgetReads, sharedRead } from "@/lib/shared-read";

const activated = new Set<string>();

/** True once the member has followed a team and made a pick. About ten parts of every page ask this at once, so they share one answer. */
export const hasActivated = (userId: string): Promise<boolean> =>
  sharedRead(`activated:${userId}`, async () => {
    const db = supabase as unknown as SupabaseClient;
    const [follows, picks] = await Promise.all(
      ["team_follows", "predictions"].map((table) =>
        db.from(table).select("user_id").eq("user_id", userId).limit(1),
      ),
    );
    return Boolean(follows?.data?.length && picks?.data?.length);
  });

/**
 * True while a new member must not be distracted: during sign-up, and for a signed-in member until the two primary
 * quests are done (follow a team, make a first pick). Pop-ups, prompts and promotions wait. Guests are unaffected
 * outside /join. The cookie banner is never held back.
 */
export function useOnboardingQuiet(): boolean {
  const { user, loading } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const userId = user?.id;
  const [done, setDone] = useState(() => Boolean(userId && activated.has(userId)));
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const again = () => {
      forgetReads("activated:");
      setTick((n) => n + 1);
    };
    window.addEventListener("puntr:kickoff:refresh", again);
    return () => window.removeEventListener("puntr:kickoff:refresh", again);
  }, []);

  useEffect(() => {
    if (!userId) return setDone(false);
    if (activated.has(userId)) return setDone(true);
    setDone(false);
    let live = true;
    void hasActivated(userId).then((yes) => {
      if (!yes) return;
      activated.add(userId);
      if (live) setDone(true);
    });
    return () => {
      live = false;
    };
  }, [userId, path, tick]);

  if (path.startsWith("/join")) return true;
  return loading || (Boolean(userId) && !done);
}
