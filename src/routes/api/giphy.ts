import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/giphy")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const apiKey = process.env.GIPHY_API_KEY;
        if (!apiKey) {
          return Response.json({ error: "GIF search is not configured yet." }, { status: 503 });
        }

        const url = new URL(request.url);
        const query = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
        const endpoint = query
          ? "https://api.giphy.com/v1/gifs/search"
          : "https://api.giphy.com/v1/gifs/trending";
        const params = new URLSearchParams({
          api_key: apiKey,
          limit: "18",
          rating: "pg-13",
          lang: "en",
          ...(query ? { q: query } : {}),
        });

        try {
          const upstream = await fetch(`${endpoint}?${params.toString()}`, {
            headers: { Accept: "application/json" },
          });
          if (!upstream.ok) {
            return Response.json({ error: "GIF search is temporarily unavailable." }, { status: 502 });
          }
          const payload = await upstream.json();
          const data = Array.isArray(payload.data)
            ? payload.data
                .map((gif: any) => ({
                  id: String(gif.id),
                  title: String(gif.title ?? "GIF"),
                  preview:
                    gif.images?.fixed_width_small?.url ??
                    gif.images?.preview_gif?.url ??
                    null,
                  url: gif.images?.original?.url ?? gif.images?.fixed_width?.url ?? null,
                  width: Number(gif.images?.fixed_width?.width ?? 0),
                  height: Number(gif.images?.fixed_width?.height ?? 0),
                }))
                .filter((gif: any) => gif.preview && gif.url)
            : [];

          return Response.json(
            { data },
            { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
          );
        } catch {
          return Response.json({ error: "GIF search is temporarily unavailable." }, { status: 502 });
        }
      },
    },
  },
});
