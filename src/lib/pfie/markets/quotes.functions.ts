import { createServerFn } from "@tanstack/react-start";

import type { PolymarketComparison } from "@/components/intel/polymarket-odds";

export const fetchPolymarketComparison = createServerFn({ method: "GET" })
  .validator((data: { fixtureId: string }) => data)
  .handler(async ({ data }): Promise<PolymarketComparison> => {
    const { getPolymarketComparisonForFixture } = await import("./provider.server");
    return getPolymarketComparisonForFixture(data.fixtureId);
  });
