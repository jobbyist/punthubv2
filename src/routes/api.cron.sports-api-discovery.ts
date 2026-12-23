import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { parseLeagueIds } from "@/lib/sports/competitions";

const FOOTBALL_BASE = "https://v3.football.api-sports.io";
const SEARCH_TERMS = [
  "Bundesliga",
  "La Liga",
  "Serie A",
  "Ligue 1",
  "EFL Championship",
  "UEFA Conference League",
  "CAF Confederation Cup",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function apiRequest(
  apiKey: string,
  path: string,
  params: Record<string, string> = {},
): Promise<{ httpStatus: number; errors: unknown; response: unknown }> {
  const url = new URL(path, FOOTBALL_BASE);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: { "x-apisports-key": apiKey },
    signal: AbortSignal.timeout(12_000),
  });
  const body: unknown = await response.json();
  const envelope = isRecord(body) ? body : {};
  return {
    httpStatus: response.status,
    errors: envelope["errors"] ?? null,
    response: envelope["response"] ?? null,
  };
}

function summariseLeague(item: unknown) {
  if (!isRecord(item)) return null;
  const league = isRecord(item["league"]) ? item["league"] : item;
  const country = isRecord(item["country"]) ? item["country"] : {};
  const seasons = Array.isArray(item["seasons"]) ? item["seasons"] : [];
  const seasonSummary = seasons
    .filter(isRecord)
    .map((season) => ({
      year: typeof season["year"] === "number" ? season["year"] : null,
      current: season["current"] === true,
      start: typeof season["start"] === "string" ? season["start"] : null,
      end: typeof season["end"] === "string" ? season["end"] : null,
    }))
    .filter((season) => season.year !== null)
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
    .slice(0, 3);
  return {
    id: typeof league["id"] === "number" ? league["id"] : null,
    name: typeof league["name"] === "string" ? league["name"] : null,
    country: typeof country["name"] === "string" ? country["name"] : null,
    seasons: seasonSummary,
  };
}

export const Route = createFileRoute("/api/cron/sports-api-discovery")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;

        const apiKey = process.env["SPORTS_API_KEY"]?.trim();
        if (!apiKey) {
          return Response.json(
            { ok: false, error: "sports_api_key_not_configured" },
            { status: 503 },
          );
        }

        try {
          const status = await apiRequest(apiKey, "/status");
          const statusData = isRecord(status.response) ? status.response : {};
          const subscription = isRecord(statusData["subscription"])
            ? statusData["subscription"]
            : {};
          const requests = isRecord(statusData["requests"]) ? statusData["requests"] : {};
          const searches = await Promise.all(
            SEARCH_TERMS.map(async (term) => {
              try {
                const result = await apiRequest(apiKey, "/leagues", { search: term });
                const items = Array.isArray(result.response) ? result.response : [];
                return {
                  term,
                  httpStatus: result.httpStatus,
                  errors: result.errors,
                  candidates: items.map(summariseLeague).filter(Boolean),
                };
              } catch (error) {
                return {
                  term,
                  error: error instanceof Error ? error.message : "league_search_failed",
                  candidates: [],
                };
              }
            }),
          );

          return Response.json(
            {
              ok: status.httpStatus === 200 && !status.errors,
              provider: "api-sports",
              keyConfigured: true,
              status: {
                httpStatus: status.httpStatus,
                errors: status.errors,
                subscription: {
                  plan: typeof subscription["plan"] === "string" ? subscription["plan"] : null,
                  active:
                    typeof subscription["active"] === "boolean" ? subscription["active"] : null,
                  end: typeof subscription["end"] === "string" ? subscription["end"] : null,
                },
                requests: {
                  current: typeof requests["current"] === "number" ? requests["current"] : null,
                  dailyLimit:
                    typeof requests["limit_day"] === "number" ? requests["limit_day"] : null,
                },
              },
              configuredLeagueIds: parseLeagueIds(process.env["SPORTS_LEAGUE_IDS"]),
              searches,
            },
            { headers: { "cache-control": "no-store" } },
          );
        } catch (error) {
          return Response.json(
            {
              ok: false,
              provider: "api-sports",
              keyConfigured: true,
              error: error instanceof Error ? error.message : "sports_api_discovery_failed",
            },
            { status: 502 },
          );
        }
      },
    },
  },
});
