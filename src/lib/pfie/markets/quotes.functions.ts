import { createServerFn } from "@tanstack/react-start";

import type { PolymarketComparison } from "@/components/intel/polymarket-odds";

export const fetchPolymarketComparison = createServerFn({ method: "GET" })
  .validator((data: { fixtureId: string }) => data)
  .handler(async ({ data }): Promise<PolymarketComparison> => {
    const { getPolymarketComparisonForFixture } = await import("./provider.server");
    return getPolymarketComparisonForFixture(data.fixtureId);
  });

/** Match-result prices for up to 20 fixtures, for quick picks and the homepage hero. */
export const fetchMatchResultPrices = createServerFn({ method: "GET" })
  .validator((data: { fixtureIds: string[] }) => ({
    fixtureIds: (Array.isArray(data?.fixtureIds) ? data.fixtureIds : [])
      .filter((id): id is string => typeof id === "string")
      .slice(0, 20),
  }))
  .handler(async ({ data }) => {
    const { getMatchResultPrices } = await import("./provider.server");
    return getMatchResultPrices(data.fixtureIds);
  });
