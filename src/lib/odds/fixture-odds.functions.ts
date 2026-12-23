import { createServerFn } from "@tanstack/react-start";

/** Odds for every market on up to 30 upcoming matches: Polymarket first, a Puntr estimate for the rest. */
export const fetchFixtureOdds = createServerFn({ method: "GET" })
  .validator((data: { fixtureIds: string[] }) => ({
    fixtureIds: (Array.isArray(data?.fixtureIds) ? data.fixtureIds : [])
      .filter((id): id is string => typeof id === "string")
      .slice(0, 30),
  }))
  .handler(async ({ data }) => {
    const { getFixtureOdds } = await import("./fixture-odds.server");
    return getFixtureOdds(data.fixtureIds);
  });
