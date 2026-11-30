import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let quotaClient: SupabaseClient | null = null;
function getQuotaClient(): SupabaseClient {
  if (quotaClient) return quotaClient;
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Server-side Supabase credentials are not configured.");
  }
  quotaClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return quotaClient;
}
const GIPHY_HOURLY_LIMIT = 90;

type QuotaDecision = {
  allowed: boolean;
  limit: number;
  remaining: number;
  reset_at: string;
};

function quotaHeaders(quota: QuotaDecision) {
  const resetMs = new Date(quota.reset_at).getTime();
  const retryAfter = Math.max(1, Math.ceil((resetMs - Date.now()) / 1000));
  return {
    "X-RateLimit-Limit": String(quota.limit || GIPHY_HOURLY_LIMIT),
    "X-RateLimit-Remaining": String(Math.max(0, quota.remaining)),
    "X-RateLimit-Reset": String(Math.ceil(resetMs / 1000)),
  };
}

export const Route = createFileRoute("/api/giphy")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const apiKey = process.env.GIPHY_API_KEY;
        if (!apiKey) {
          return Response.json(
            { error: "GIF search is not configured yet." },
            { status: 503, headers: { "Cache-Control": "no-store" } },
          );
        }

        const url = new URL(request.url);
        const query = (url.searchParams.get("q") ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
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

        // This database-backed atomic counter is shared by all serverless instances.
        // Fail closed: never call GIPHY if quota enforcement cannot be confirmed.
        let quota: QuotaDecision;
        try {
          const { data, error } = await getQuotaClient().rpc("consume_giphy_hourly_quota");
          if (error || !data || typeof data !== "object") {
            console.error("GIPHY quota guard failed", error);
            return Response.json(
              { error: "GIF search is temporarily unavailable. Please try again shortly." },
              { status: 503, headers: { "Cache-Control": "no-store" } },
            );
          }
          quota = data as QuotaDecision;
        } catch (error) {
          console.error("GIPHY quota guard threw", error);
          return Response.json(
            { error: "GIF search is temporarily unavailable. Please try again shortly." },
            { status: 503, headers: { "Cache-Control": "no-store" } },
          );
        }

        if (!quota.allowed) {
          const headers = quotaHeaders(quota);
          return Response.json(
            {
              error: "The shared GIPHY hourly request allowance has been reached. Please try again after the hourly reset.",
              limit: quota.limit,
              remaining: 0,
              resetAt: quota.reset_at,
            },
            {
              status: 429,
              headers: { ...headers, "Retry-After": headers["X-RateLimit-Reset"] ? String(Math.max(1, Math.ceil((new Date(quota.reset_at).getTime() - Date.now()) / 1000))) : "3600", "Cache-Control": "no-store" },
            },
          );
        }

        try {
          const upstream = await fetch(`${endpoint}?${params.toString()}`, {
            headers: { Accept: "application/json" },
            signal: request.signal,
          });
          if (!upstream.ok) {
            return Response.json(
              { error: "GIF search is temporarily unavailable." },
              {
                status: upstream.status === 429 ? 503 : 502,
                headers: { ...quotaHeaders(quota), "Cache-Control": "no-store" },
              },
            );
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
                .filter((gif: any) => {
                  if (!gif.preview || !gif.url) return false;
                  try {
                    const previewHost = new URL(gif.preview).hostname;
                    const originalHost = new URL(gif.url).hostname;
                    return (
                      /^media[0-9]*\.giphy\.com$/.test(previewHost) &&
                      /^media[0-9]*\.giphy\.com$/.test(originalHost)
                    );
                  } catch {
                    return false;
                  }
                })
            : [];

          return Response.json(
            { data },
            {
              headers: {
                ...quotaHeaders(quota),
                "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
              },
            },
          );
        } catch (error) {
          console.error("GIPHY upstream request failed", error);
          return Response.json(
            { error: "GIF search is temporarily unavailable." },
            { status: 502, headers: { ...quotaHeaders(quota), "Cache-Control": "no-store" } },
          );
        }
      },
    },
  },
});
