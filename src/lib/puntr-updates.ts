/**
 * What is new on Puntr and what is coming: the one list behind the homepage ("New on Puntr" and "Coming next") and
 * the roadmap. How it works links here too, so the three pages never tell different stories.
 *
 * Owner rule (25 Dec 2026): update this list, How it works, the roadmap and the homepage with every release. See
 * "Pages stay in step with releases" in CLAUDE.md.
 *
 * - Copy lives in the `updates` namespace: `live.<key>`, `coming.<key>` and `later.<key>`, in en-ZA and af.
 * - Items come and go by their own dates, so nothing stays listed as "coming" after it has happened. A date only
 *   moves an item when the product really switches on that date; anything else is left out until it is live.
 * - Fantasy Arena follows its own switches in Admin, not a date: see `arenaStage`. So do Story Mode,
 *   Face-Off and rare cards.
 * - Market Moves, Beat the market and Puntr v the market follow their switches in Admin > Market features.
 * - Never list a feature the owner has not cleared for public mention, and never give a date that is not confirmed.
 */
import { ARENA_OPENS_AT, beforeOpening, extraStage, type ArenaExtra } from "@/lib/arena-showcase";
import type { ArenaSport } from "@/lib/fantasy-rules";
import type { MarketFeature } from "@/lib/market/api";
import { ANNUAL_PASS_CLOSES_AT } from "@/lib/phase";
import { PSL_HUB_PATH } from "@/lib/competitions/directory";
import { SCORE_MODE_RELEASE_AT } from "@/lib/score-mode";

export interface LiveUpdate {
  key: string;
  to: string;
  /** When members could first use it (ISO). Hidden until then, newest first. */
  since: string;
}

/** Features members can use today. */
export const LIVE_UPDATES = [
  { key: "simpleScore", to: "/leagues", since: SCORE_MODE_RELEASE_AT },
  // Shown only while the Arena is open to every member. `since` just sets its place in the list.
  { key: "fantasyArena", to: "/fantasy-arena", since: ARENA_OPENS_AT },
  // Each shown only while it is open to members too (`openArenaExtras()`).
  { key: "arenaStory", to: "/fantasy-arena", since: ARENA_OPENS_AT },
  { key: "arenaFaceoff", to: "/fantasy-arena", since: ARENA_OPENS_AT },
  { key: "arenaCards", to: "/fantasy-arena", since: ARENA_OPENS_AT },
  // Each shown only while it is open to every member (`openMarketFeatures()`). `since` sets its place in the list.
  { key: "marketMoves", to: "/market-moves", since: "2026-12-29T09:02:00+02:00" },
  { key: "beatTheMarket", to: "/beat-the-market", since: "2026-12-29T09:01:00+02:00" },
  { key: "puntrVMarket", to: "/puntr-v-the-market", since: "2026-12-29T09:00:00+02:00" },
  { key: "messages", to: "/messages", since: "2026-12-25T20:00:00+02:00" },
  { key: "duelPreview", to: "/duels", since: "2026-12-25T19:00:00+02:00" },
  { key: "oddsFilledIn", to: "/fixtures", since: "2026-12-24T12:00:00+02:00" },
  { key: "quickPicks", to: "/discover", since: "2026-12-24T11:00:00+02:00" },
  { key: "pools", to: "/pools", since: "2026-12-21T12:00:00+02:00" },
  { key: "magazine", to: "/no-punt-intended", since: "2026-12-19T14:00:00+02:00" },
  { key: "moreLeagues", to: "/sports/soccer", since: "2026-12-19T12:00:00+02:00" },
  { key: "pslHub", to: PSL_HUB_PATH, since: "2026-12-18T12:00:00+02:00" },
] as const satisfies readonly LiveUpdate[];

/**
 * How the date reads on the page:
 * - range: from one day to another, then "On now" once it starts
 * - lastDay: a closing date
 * - on: a single day
 * - own: the item's own words (`coming.<key>.when`), for "every Friday" or a month without a day
 */
export type ComingWhen = "range" | "lastDay" | "on" | "own";

export interface ComingUpdate {
  key: string;
  to: string;
  when: ComingWhen;
  /** Where it sits in the list, and the start of a range (ISO). */
  from: string;
  /** Gone from every page after this moment (ISO). */
  until: string;
}

/** Dated and confirmed. Each one leaves the page by itself. */
export const COMING_UPDATES = [
  {
    key: "festiveLeague",
    to: "/l/ZN4R6ZF",
    when: "range",
    from: "2026-12-26T00:00:00+02:00",
    until: "2027-01-07T23:59:59+02:00",
  },
  {
    key: "doubleBonus",
    to: "/leagues",
    when: "lastDay",
    from: "2026-12-26T00:00:00+02:00",
    until: "2027-01-03T23:59:59+02:00",
  },
  {
    key: "fantasyArena",
    to: "/fantasy-arena",
    when: "on",
    from: ARENA_OPENS_AT,
    until: "2026-12-29T00:00:00+02:00",
  },
  {
    key: "npiVol3",
    to: "/no-punt-intended",
    when: "on",
    from: "2026-12-31T12:00:00+02:00",
    until: "2026-12-31T12:00:00+02:00",
  },
  {
    key: "annualPass",
    to: "/pricing",
    when: "lastDay",
    from: ANNUAL_PASS_CLOSES_AT,
    until: ANNUAL_PASS_CLOSES_AT,
  },
  {
    key: "giveaway",
    to: "/leagues",
    when: "own",
    from: "2027-01-01T00:00:00+02:00",
    until: "2027-01-31T23:59:59+02:00",
  },
  {
    key: "simpleScore",
    to: "/leagues",
    when: "on",
    from: SCORE_MODE_RELEASE_AT,
    until: SCORE_MODE_RELEASE_AT,
  },
  {
    key: "npiFridays",
    to: "/no-punt-intended",
    when: "own",
    from: "2027-01-08T12:00:00+02:00",
    until: "2027-01-29T12:00:00+02:00",
  },
  {
    key: "goodSport",
    to: "/the-good-sport",
    when: "own",
    from: "2027-03-01T00:00:00+02:00",
    until: "2027-03-31T23:59:59+02:00",
  },
] as const satisfies readonly ComingUpdate[];

/** On the way, with no date promised. */
export const LATER_UPDATES = [
  { key: "fantasyArena", to: "/fantasy-arena" },
  // Only if the Arena opened without them.
  { key: "arenaStory", to: "/fantasy-arena" },
  { key: "arenaFaceoff", to: "/fantasy-arena" },
  { key: "arenaCards", to: "/fantasy-arena" },
  { key: "apps", to: null },
  { key: "languages", to: null },
  { key: "referrals", to: "/referrals" },
] as const satisfies readonly { key: string; to: string | null }[];

export type LiveKey = (typeof LIVE_UPDATES)[number]["key"];
export type ComingKey = (typeof COMING_UPDATES)[number]["key"];

/**
 * The one list Fantasy Arena belongs in: "live" while members can play at least one sport (`open`, from
 * `openArenaSports()`), "coming" until the opening day is over, and "later" if that day passes with it still closed.
 */
export function arenaStage(now: number, open: readonly ArenaSport[]): "live" | "coming" | "later" {
  if (open.length > 0) return "live";
  return beforeOpening(now) ? "coming" : "later";
}

const EXTRA: Record<string, ArenaExtra | undefined> = {
  arenaStory: "story",
  arenaFaceoff: "faceoff",
  arenaCards: "cards",
};

/** The switch behind each market item, here and in How it works. */
export const MARKET_ITEM: Readonly<Record<string, MarketFeature | undefined>> = {
  marketMoves: "market_moves",
  beatTheMarket: "beat_market",
  puntrVMarket: "market_week",
};

/** Live today, newest first. */
export function liveUpdates(
  now: number,
  open: readonly ArenaSport[],
  extras: readonly ArenaExtra[] = [],
  market: readonly MarketFeature[] = [],
): (typeof LIVE_UPDATES)[number][] {
  return LIVE_UPDATES.filter((u) => {
    const gate = MARKET_ITEM[u.key];
    if (gate) return market.includes(gate);
    const extra = EXTRA[u.key];
    if (extra) return arenaStage(now, open) === "live" && extras.includes(extra);
    return u.key === "fantasyArena" ? arenaStage(now, open) === "live" : Date.parse(u.since) <= now;
  }).sort((a, b) => Date.parse(b.since) - Date.parse(a.since));
}

/** Still to come (or running now), soonest first. */
export function comingUpdates(
  now: number,
  open: readonly ArenaSport[],
): (typeof COMING_UPDATES)[number][] {
  return COMING_UPDATES.filter((u) =>
    u.key === "fantasyArena" ? arenaStage(now, open) === "coming" : now < Date.parse(u.until),
  ).sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
}

/** No date promised. */
export function laterUpdates(
  now: number,
  open: readonly ArenaSport[],
  extras: readonly ArenaExtra[] = [],
): (typeof LATER_UPDATES)[number][] {
  return LATER_UPDATES.filter((u) => {
    const extra = EXTRA[u.key];
    if (extra) return arenaStage(now, open) === "live" && extraStage(extra, extras, now) === "soon";
    return u.key !== "fantasyArena" || arenaStage(now, open) === "later";
  });
}

/** True while a range is running. */
export function onNow(u: ComingUpdate, now: number): boolean {
  return u.when === "range" && now >= Date.parse(u.from) && now <= Date.parse(u.until);
}

/** Analytics name for an item: "quickPicks" -> "quick_picks". */
export const destinationOf = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
