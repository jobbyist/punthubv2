import { createFileRoute } from "@tanstack/react-router";

/**
 * Live partners and their approved creatives, for the ad spots. The answer is the same for every visitor, so the CDN
 * keeps it for five minutes instead of two database reads on every page load. A partner paused in Admin > Affiliates
 * is therefore gone within about ten minutes.
 */
export const Route = createFileRoute("/api/live-partners")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { supabase } = await import("@/integrations/supabase/client");
          const db = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
          const signal = AbortSignal.timeout(5000);
          const [p, c] = await Promise.all([
            db.from("public_affiliate_partners").select("*").order("name").abortSignal(signal),
            db.from("public_affiliate_creatives").select("*").abortSignal(signal),
          ]);
          if (p.error) throw p.error;
          return Response.json(
            { partners: p.data ?? [], creatives: c.error ? [] : (c.data ?? []) },
            { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } },
          );
        } catch {
          // Status 200 so the CDN keeps it for a minute: a slow database is not asked again by every visitor.
          return Response.json(
            { unavailable: true },
            { headers: { "Cache-Control": "public, max-age=30, s-maxage=60" } },
          );
        }
      },
    },
  },
});
