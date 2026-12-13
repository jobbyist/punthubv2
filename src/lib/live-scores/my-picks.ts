import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

/**
 * Fixture ids the signed-in member has an ungraded pick on. Read-only, used only to group the Live Scores page;
 * nothing about the picks is shown or sent anywhere.
 */
export function useMyOpenPickFixtureIds(userId: string | undefined): ReadonlySet<string> {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (!userId) {
      setIds(new Set());
      return;
    }
    let live = true;
    void supabase
      .from("predictions")
      .select("fixture_id")
      .eq("user_id", userId)
      .is("result", null)
      .limit(500)
      .then(({ data }) => {
        if (live && data) setIds(new Set(data.map((r) => r.fixture_id)));
      });
    return () => {
      live = false;
    };
  }, [userId]);
  return ids;
}
