import { describe, expect, it } from "vitest";

import { createParallelSearch } from "./providers.server";

describe("Parallel search request", () => {
  it("sends a domain filter under advanced_settings, the only place the v1 API accepts it", async () => {
    const bodies: Record<string, unknown>[] = [];
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return Response.json({ results: [{ url: "https://www.sofascore.com/football/team/x/1" }] });
    }) as unknown as typeof fetch;
    const search = createParallelSearch("k", { fetchImpl });
    await search.search({
      objective: "o",
      queries: ["q"],
      maxResults: 5,
      includeDomains: ["sofascore.com"],
    });
    await search.search({ objective: "o", queries: ["q"], maxResults: 5 });
    expect(bodies[0]).not.toHaveProperty("source_policy");
    expect(bodies[0]?.["advanced_settings"]).toEqual({
      source_policy: { include_domains: ["sofascore.com"] },
    });
    expect(bodies[1]).not.toHaveProperty("advanced_settings");
  });
});
