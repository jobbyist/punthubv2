import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const COMPETITIONS = [
  "Premier League",
  "Bundesliga",
  "UEFA Champions League",
  "Saudi Pro League",
  "La Liga",
] as const;
type Competition = (typeof COMPETITIONS)[number];
async function adminContext(context: { supabase: SupabaseClient; userId: string }) {
  const { data, error } = await context.supabase.rpc("is_admin");
  if (error || data !== true) throw new Error("Admin access required.");
  return context.userId;
}
function validate(input: { competitions: Competition[] }) {
  if (
    !Array.isArray(input.competitions) ||
    !input.competitions.length ||
    input.competitions.some((x) => !COMPETITIONS.includes(x))
  )
    throw new Error("Select at least one supported competition.");
  return { competitions: [...new Set(input.competitions)] };
}
export const adminPolymarketDiscoveryPreview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(validate)
  .handler(async ({ context, data }) => {
    await adminContext(context as { supabase: SupabaseClient; userId: string });
    const { previewManualPolymarketDiscovery } =
      await import("@/lib/pfie/markets/manual-discovery.server");
    return previewManualPolymarketDiscovery(data.competitions);
  });
export const adminPolymarketDiscoveryRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(validate)
  .handler(async ({ context, data }) => {
    const adminId = await adminContext(context as { supabase: SupabaseClient; userId: string });
    if (process.env["PFIE_POLYMARKET_INGESTION_ENABLED"] !== "true")
      throw new Error("Polymarket ingestion feature flag is disabled.");
    const { runManualPolymarketDiscovery } =
      await import("@/lib/pfie/markets/manual-discovery.server");
    return runManualPolymarketDiscovery(data.competitions, adminId);
  });
