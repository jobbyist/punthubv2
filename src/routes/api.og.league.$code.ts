import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Link preview picture for a Mini-League invite (`og:image` on /l/CODE), so a pool shared on WhatsApp shows its
 * name on Puntr's card. Uses only what the public invite page already shows. Unknown or archived codes get the
 * site's default picture.
 */
export const Route = createFileRoute("/api/og/league/$code")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const origin = new URL(request.url).origin;
        const fallback = Response.redirect(`${origin}/og/puntr.png`, 302);
        const code = String(params.code ?? "").toUpperCase();
        const { LEAGUE_CODE, fetchLeaguePreview } = await import("@/lib/leagues-data");
        if (!LEAGUE_CODE.test(code)) return fallback;
        try {
          const preview = await fetchLeaguePreview(code);
          if (!preview) return fallback;
          const { renderLeagueCard } = await import("@/lib/og/league-card.server");
          const png = await renderLeagueCard(
            {
              name: preview.name,
              captain: preview.captain,
              members: preview.members,
              expected: preview.expected ?? null,
              moved: preview.moved === true,
            },
            origin,
          );
          return new Response(png as BodyInit, {
            headers: {
              "content-type": "image/png",
              // Member counts change: crawlers may keep it for 10 minutes, the CDN serves a stale copy while it refreshes.
              "cache-control": "public, max-age=600, s-maxage=600, stale-while-revalidate=3600",
            },
          });
        } catch (e) {
          console.error("league og image failed", e);
          return fallback;
        }
      },
    },
  },
});
