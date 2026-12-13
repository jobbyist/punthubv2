import { SPORT_ROADMAP, weekWindow, type RoadmapSport } from "./roadmap";

/**
 * The About page's "Coming next" list. It reads src/lib/roadmap.ts, the single source for sports and weeks, and
 * groups sports that share a window (basketball and rugby). Football is live, so it is not listed.
 */
export type ComingNext = {
  sports: RoadmapSport[];
  weeks: readonly [number, number];
  from: string;
  to: string;
};

export function comingNext(launch: string): ComingNext[] {
  const groups = new Map<string, ComingNext>();
  for (const { sport, weeks } of SPORT_ROADMAP) {
    if (sport === "soccer") continue;
    const { from, to } = weekWindow(launch, weeks);
    const entry = groups.get(from) ?? { sports: [], weeks, from, to };
    entry.sports.push(sport);
    if (to > entry.to) entry.to = to;
    groups.set(from, entry);
  }
  return [...groups.values()];
}

/**
 * Layers of the platform on the About page, each linking to the page that delivers it. Only things that are live
 * for every member belong here. PuntPicks is added at runtime, and only once it is switched on.
 * Every entry needs `ecosystem.<key>.title` and `.body` in en-ZA and af (about-page.test.ts checks this).
 */
export const ABOUT_LAYER_KEYS = [
  "discover",
  "teams",
  "tables",
  "analysis",
  "record",
  "duels",
  "board",
  "ai",
  "tools",
  "credits",
  "points",
  "pro",
  "puntpicks",
] as const;
export type AboutLayerKey = (typeof ABOUT_LAYER_KEYS)[number];
