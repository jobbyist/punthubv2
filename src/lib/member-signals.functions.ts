import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { MemberSignals } from "@/lib/ui-rules";

export const getMemberSignals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MemberSignals> => {
    const { userId, supabase } = context as unknown as { userId: string; supabase: SupabaseClient };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as SupabaseClient;
    const [balance, pro, restrictions] = await Promise.all([
      // credit_balance is service-role only; the member id comes from the verified session.
      db.rpc("credit_balance", { p_user: userId }),
      supabase.rpc("has_entitlement", { p_user: userId, p_entitlement: "pro" }),
      db
        .from("responsible_play_restrictions")
        .select("kind")
        .eq("user_id", userId)
        .in("status", ["active", "reinstatement_requested"])
        .limit(1),
    ]);
    if (balance.error || restrictions.error) throw new Error("signals_unavailable");
    return {
      balance: Number(balance.data ?? 0),
      pro: pro.data === true,
      onBreak: (restrictions.data ?? []).length > 0,
    };
  });
