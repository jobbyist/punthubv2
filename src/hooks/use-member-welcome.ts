import { useEffect, useState } from "react";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { createdAfterRequirement } from "@/lib/onboarding";

const SEEN_KEY = "discover_welcomed_at";

/**
 * Who to greet on Discover, and whether this is their very first visit. The visit is remembered on the account,
 * so it holds on every device. `ready` stays false until both answers are known.
 */
export function useMemberWelcome() {
  const { user, profile } = useSession();
  const userId = user?.id;
  const [state, setState] = useState<{
    id: string;
    firstName: string | null;
    firstVisit: boolean;
  }>();

  useEffect(() => {
    if (!user || !profile) return;
    const firstVisit = !user.user_metadata?.[SEEN_KEY] && createdAfterRequirement(user.created_at);
    let live = true;
    void supabase
      .from("member_details")
      .select("first_name")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!live) return;
        setState({ id: user.id, firstName: data?.first_name?.trim() || null, firstVisit });
        if (firstVisit)
          void supabase.auth.updateUser({ data: { [SEEN_KEY]: new Date().toISOString() } });
      });
    return () => {
      live = false;
    };
    // Asked once per account per visit: marking the visit must not flip the greeting under the reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, profile?.id]);

  const ready = !!state && state.id === userId;
  return {
    ready,
    firstVisit: ready && state.firstVisit,
    name: (ready && state.firstName) || profile?.display_name || profile?.username || "",
  };
}
