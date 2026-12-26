import { CalendarDays, Gift, ListOrdered, Medal, Trophy, type LucideIcon } from "lucide-react";

import type { MarketFeature } from "@/lib/market/api";

/**
 * The site's destinations in one place: header, menu, bottom navigation and footer all read from here, so a page is
 * never listed under two names. Copy lives in the `nav` namespace (`menu.tile`, `menu.group`, `menu.item`).
 */
export type NavLink = { key: string; to: string };

/** Links that show only once their feature is open to the visitor (see `useMarketAccess`). */
export const GATED_LINKS = {
  marketMoves: "market_moves",
  beatTheMarket: "beat_market",
  puntrVMarket: "market_week",
} as const satisfies Record<string, MarketFeature>;

/** The links this visitor may see. `open` lists the features they can open. */
export const openLinks = <T extends readonly { key: string }[]>(
  items: T,
  open: readonly MarketFeature[] | undefined,
): T[number][] =>
  items.filter(({ key }) => {
    const gate = (GATED_LINKS as Record<string, MarketFeature>)[key];
    return !gate || (open?.includes(gate) ?? false);
  });

/**
 * Fantasy Arena's two addresses. A member goes straight to where they play (that address shows the public page, or the
 * break message, to anyone who can't play yet). A visitor gets the public page.
 */
export const ARENA_NAV = { visitor: "/fantasy-arena", member: "/fantasy-arena/play" } as const;

/** The desktop header row. `roomy` links need a window of 1280px; below that they are in the menu only. */
export const HEADER_LINKS = [
  { key: "matchday", to: "/discover" },
  { key: "leagues", to: "/leagues" },
  { key: "fantasyArena", to: ARENA_NAV.visitor },
  { key: "leaderboards", to: "/leaderboards" },
  { key: "rewards", to: "/rewards", roomy: true },
  { key: "newsroom", to: "/newsroom", roomy: true },
] as const satisfies readonly (NavLink & { roomy?: boolean })[];

/** The big tiles at the top of the menu, two to a row. A `wide` tile takes a row of its own. */
export const MENU_TILES = [
  { key: "matchday", to: "/discover", icon: CalendarDays, look: "pitch" },
  { key: "leagues", to: "/leagues", icon: Medal, look: "sun" },
  { key: "fantasyArena", to: ARENA_NAV.visitor, icon: Trophy, look: "arena" },
  { key: "rewards", to: "/rewards", icon: Gift, look: "mint" },
  { key: "leaderboards", to: "/leaderboards", icon: ListOrdered, look: "card", wide: true },
] as const satisfies readonly (NavLink & {
  icon: LucideIcon;
  look: "pitch" | "mint" | "sun" | "card" | "arena";
  wide?: boolean;
})[];

export const MENU_GROUPS = [
  {
    key: "matches",
    items: [
      { key: "fixtures", to: "/fixtures" },
      { key: "liveScores", to: "/live-scores" },
      { key: "results", to: "/results" },
      { key: "marketMoves", to: "/market-moves" },
      { key: "tables", to: "/tables" },
      { key: "teams", to: "/teams" },
      { key: "competitions", to: "/competitions" },
    ],
  },
  {
    key: "community",
    items: [
      { key: "discussions", to: "/forum" },
      { key: "messages", to: "/messages" },
      { key: "duels", to: "/duels" },
      { key: "beatTheMarket", to: "/beat-the-market" },
      { key: "puntrVMarket", to: "/puntr-v-the-market" },
      { key: "tipsterSupport", to: "/tipster-support" },
      { key: "pools", to: "/pools" },
      { key: "newsroom", to: "/newsroom" },
      { key: "npi", to: "/no-punt-intended" },
    ],
  },
  {
    key: "tools",
    items: [
      { key: "puntPicks", to: "/puntpicks" },
      { key: "betslipBuilder", to: "/betslip-builder" },
      { key: "betslipConverter", to: "/betslip-converter" },
      { key: "slips", to: "/slips" },
      { key: "bookmakers", to: "/bookmakers" },
      { key: "toolkit", to: "/tools" },
    ],
  },
  {
    key: "plans",
    items: [
      { key: "puntPoints", to: "/puntpoints" },
      { key: "pricing", to: "/pricing" },
      { key: "referrals", to: "/referrals" },
    ],
  },
  {
    key: "puntr",
    items: [
      { key: "howItWorks", to: "/how-it-works" },
      { key: "about", to: "/about" },
      { key: "brandAmbassadors", to: "/brand-ambassadors" },
      { key: "roadmap", to: "/roadmap" },
      { key: "support", to: "/support" },
      { key: "feedback", to: "/feedback" },
      { key: "responsiblePlay", to: "/responsible-play" },
    ],
  },
] as const satisfies readonly { key: string; items: readonly NavLink[] }[];

/** Sheets that open from the bottom navigation. `match` lists the paths that light up the tab. */
export const DOCK_SHEETS = {
  matchday: {
    items: [
      { key: "matchday", to: "/discover" },
      { key: "liveScores", to: "/live-scores" },
      { key: "fixtures", to: "/fixtures" },
      { key: "results", to: "/results" },
      { key: "tables", to: "/tables" },
      { key: "teams", to: "/teams" },
    ],
    match: [
      "/discover",
      "/fixtures",
      "/live-scores",
      "/results",
      "/tables",
      "/match",
      "/teams",
      "/competitions",
      "/market-moves",
    ],
  },
  community: {
    items: [
      { key: "leagues", to: "/leagues" },
      { key: "leaderboards", to: "/leaderboards" },
      { key: "duels", to: "/duels" },
      { key: "discussions", to: "/forum" },
      { key: "tipsterSupport", to: "/tipster-support" },
      { key: "newsroom", to: "/newsroom" },
    ],
    match: [
      "/leaderboards",
      "/leaderboard",
      "/forum",
      "/duels",
      "/leagues",
      "/l",
      "/tipster-support",
      "/newsroom",
      "/no-punt-intended",
      "/pools",
      "/messages",
      "/beat-the-market",
      "/puntr-v-the-market",
      "/u",
    ],
  },
} as const satisfies Record<string, { items: readonly NavLink[]; match: readonly string[] }>;

export type DockSheetKey = keyof typeof DOCK_SHEETS;

export const FOOTER_GROUPS = [
  { key: "matches", items: MENU_GROUPS[0].items },
  {
    key: "community",
    items: [
      { key: "leagues", to: "/leagues" },
      { key: "leaderboards", to: "/leaderboards" },
      ...MENU_GROUPS[1].items,
    ],
  },
  {
    key: "puntr",
    items: [
      { key: "about", to: "/about" },
      { key: "howItWorks", to: "/how-it-works" },
      { key: "pricing", to: "/pricing" },
      { key: "puntPoints", to: "/puntpoints" },
      { key: "bookmakers", to: "/bookmakers" },
      { key: "brandAmbassadors", to: "/brand-ambassadors" },
      { key: "roadmap", to: "/roadmap" },
      { key: "status", to: "/status" },
      { key: "support", to: "/support" },
    ],
  },
  {
    key: "legal",
    items: [
      { key: "terms", to: "/terms" },
      { key: "privacy", to: "/privacy" },
      { key: "cookies", to: "/cookies" },
      { key: "disclosures", to: "/affiliate-disclosure" },
      { key: "refunds", to: "/refunds" },
      { key: "responsiblePlay", to: "/responsible-play" },
    ],
  },
] as const satisfies readonly { key: string; items: readonly NavLink[] }[];

/** Soccer is live; the rest say "coming soon" on their own page. */
export const ROADMAP_SPORT_KEYS = [
  "soccer",
  "rugby",
  "basketball",
  "tennis",
  "cricket",
  "combat",
  "racing",
] as const;
