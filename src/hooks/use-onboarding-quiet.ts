import type { SupabaseClient } from "@supabase/supabase-js";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";

const activated = new Set<string>();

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
    const again = () => setTick((n) => n + 1);
    window.addEventListener("puntr:kickoff:refresh", again);
    return () => window.removeEventListener("puntr:kickoff:refresh", again);
  }, []);

  useEffect(() => {
    if (!userId) return setDone(false);
    if (activated.has(userId)) return setDone(true);
    setDone(false);
    let live = true;
    const db = supabase as unknown as SupabaseClient;
    void Promise.all(
      ["team_follows", "predictions"].map((table) =>
        db.from(table).select("user_id").eq("user_id", userId).limit(1),
      ),
    ).then(([follows, picks]) => {
      if (!follows?.data?.length || !picks?.data?.length) return;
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
