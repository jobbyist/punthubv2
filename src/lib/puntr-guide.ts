import type { ArenaExtra } from "@/lib/arena-showcase";
import type { ArenaSport } from "@/lib/fantasy-rules";
import type { MarketFeature } from "@/lib/market/api";
import { MARKET_ITEM } from "@/lib/puntr-updates";

/**
 * "Your guide to Puntr": the pinned Newsroom article (19 Dec 2026) and the How it works toolkit section share this
 * list, so the two never drift apart. Every entry needs `howitworks.toolkit.items.<key>.title` and `.body` in
 * en-ZA and af (checked by puntr-guide.test.ts). Add a feature here when it goes live, and only then.
 */
export const GUIDE_SLUG = "guide-to-puntr";
export const GUIDE_VIDEO_URL = "/newsroom/puntr-guide-tour.mp4";
export const GUIDE_VIDEO_POSTER = "/newsroom/puntr-guide-tour-poster.jpg";

/** Section headings for the toolkit on How it works, in page order (copy: `howitworks.toolkit.group.<key>`). */
export const GUIDE_GROUPS = ["make", "research", "play", "more"] as const;
export type GuideGroup = (typeof GUIDE_GROUPS)[number];

export const GUIDE_TOOLKIT = [
  { key: "hub", to: "/discover", group: "make" },
  { key: "picks", to: "/fixtures", group: "make" },
  { key: "pslHub", to: "/competitions/betway-premiership", group: "make" },
  { key: "puntAi", to: "/punt-ai", group: "research" },
  { key: "puntPicks", to: "/puntpicks", group: "research" },
  { key: "builder", to: "/betslip-builder", group: "research" },
  { key: "slips", to: "/betslip-converter", group: "research" },
  { key: "leagues", to: "/leagues", group: "play" },
  { key: "pools", to: "/pools", group: "play" },
  { key: "duels", to: "/duels", group: "play" },
  { key: "messages", to: "/messages", group: "play" },
  // Each shown only while it is open to every member (Admin > Market features).
  { key: "marketMoves", to: "/market-moves", group: "research" },
  { key: "beatTheMarket", to: "/beat-the-market", group: "play" },
  { key: "puntrVMarket", to: "/puntr-v-the-market", group: "research" },
  // Shown only while members can play at least one Arena sport (see how-it-works.tsx).
  { key: "fantasyArena", to: "/fantasy-arena", group: "play" },
  // Each shown only while it is open to members too.
  { key: "arenaStory", to: "/fantasy-arena", group: "play" },
  { key: "arenaFaceoff", to: "/fantasy-arena", group: "play" },
  { key: "arenaCards", to: "/fantasy-arena", group: "play" },
  { key: "tipster", to: "/tipster-support", group: "play" },
  { key: "puntPoints", to: "/rewards", group: "more" },
  { key: "plans", to: "/pricing", group: "more" },
  { key: "magazine", to: "/no-punt-intended", group: "more" },
  { key: "control", to: "/responsible-play", group: "more" },
] as const satisfies readonly { key: string; to: string; group: GuideGroup }[];

export type GuideToolkitKey = (typeof GUIDE_TOOLKIT)[number]["key"];

/** Whether How it works lists a tool now. The Arena and what is in it follow their own switches in Admin. */
export function guideShows(
  key: GuideToolkitKey,
  arena: readonly ArenaSport[],
  extras: readonly ArenaExtra[],
  market: readonly MarketFeature[] = [],
): boolean {
  const gate = MARKET_ITEM[key];
  if (gate) return market.includes(gate);
  if (key === "fantasyArena") return arena.length > 0;
  if (key === "arenaStory") return arena.length > 0 && extras.includes("story");
  if (key === "arenaFaceoff") return arena.length > 0 && extras.includes("faceoff");
  if (key === "arenaCards") return arena.length > 0 && extras.includes("cards");
  return true;
}
