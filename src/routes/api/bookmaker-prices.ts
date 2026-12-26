import { createFileRoute } from "@tanstack/react-router";

/**
 * Current bookmaker prices for match cards. The answer is the same for every visitor, so the CDN keeps it for ten
 * minutes and the database answers once for all of them. The app asks only when the "Bookmakers" ad may show (never
 * for Puntr Pro), and drops any price over six hours old by itself.
 */
export const Route = createFileRoute("/api/bookmaker-prices")({
  server: {
    handlers: {
      GET: async () => {
        let rows: unknown = [];
        let ok = false;
        try {
          const { supabase } = await import("@/integrations/supabase/client");
          const db = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
          const { data, error } = await db
            .rpc("bookmaker_prices")
            .abortSignal(AbortSignal.timeout(5000));
          if (!error && Array.isArray(data)) {
            rows = data;
            ok = true;
          }
        } catch {
          /* cards show links without prices */
        }
        return Response.json(rows, {
          headers: {
            // A failed read is kept for a minute too, so a slow database is not asked again by every visitor.
            "Cache-Control": ok
              ? "public, max-age=300, s-maxage=600, stale-while-revalidate=600"
              : "public, max-age=60, s-maxage=60",
          },
        });
      },
    },
  },
});
