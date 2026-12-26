import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

import { marketRpc, SHARED_RPC, type SharedView } from "@/lib/market/api";

/** Seconds the CDN keeps one copy for every reader. Prices are checked every 15 minutes, a week changes once. */
const KEEP: Record<SharedView, number> = { access: 120, moves: 300, week: 600 };

/**
 * The parts of Market Moves, Beat the market and Puntr v the market that are the same for everyone, asked as a
 * signed-out visitor. Shared through the CDN so page views don't reach the database (owner, 26 Dec 2026: low load).
 */
export const Route = createFileRoute("/api/market")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const query = new URL(request.url).searchParams;
        const view = query.get("view") as SharedView | null;
        const start = query.get("start");
        if (
          !view ||
          !Object.hasOwn(SHARED_RPC, view) ||
          (start && !/^\d{4}-\d{2}-\d{2}$/.test(start))
        )
          return Response.json({ error: "invalid_view" }, { status: 400 });
        try {
          const data = await marketRpc(
            SHARED_RPC[view],
            view === "week" && start ? { p_start: start } : undefined,
          );
          return Response.json(data, {
            headers: {
              "Cache-Control": `public, max-age=60, s-maxage=${KEEP[view]}, stale-while-revalidate=${KEEP[view] * 4}`,
            },
          });
        } catch (error) {
          console.error("market read failed", view, error);
          return Response.json(
            { error: "unavailable" },
            { status: 503, headers: { "Cache-Control": "no-store" } },
          );
        }
      },
    },
  },
});
