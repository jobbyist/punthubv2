import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { polymarketOddsProvider } from "@/lib/pfie/markets/polymarket-provider.server";

export const Route = createFileRoute("/api/polymarket/$fixtureId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const fixtureId = params.fixtureId;
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fixtureId)) {
          return Response.json({ status: "unavailable", error: "invalid_fixture_id" }, { status: 400 });
        }

        const { data, error } = await supabaseAdmin
          .from("fixtures")
          .select("id,sport,competition,home,away,kickoff_at")
          .eq("id", fixtureId)
          .maybeSingle();
        if (error) {
          console.error("polymarket comparison fixture lookup failed", error.message);
          return Response.json({ status: "unavailable" }, { status: 503 });
        }
        if (!data) return Response.json({ status: "unavailable" }, { status: 404 });
        if (data.sport !== "soccer") return Response.json({ status: "unavailable" });

        const comparison = await polymarketOddsProvider.getComparison({
          fixtureId: data.id,
          sport: "soccer",
          competition: data.competition,
          home: data.home,
          away: data.away,
          kickoffAt: data.kickoff_at,
        }).catch((cause: unknown) => {
          console.error(
            "polymarket comparison lookup failed",
            cause instanceof Error ? cause.message : "unknown_error",
          );
          return null;
        });
        if (!comparison) {
          return Response.json({ status: "unavailable" }, { status: 503 });
        }
        return Response.json(comparison, {
          headers: {
            "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
            "Vary": "Accept-Encoding",
          },
        });
      },
    },
  },
});
