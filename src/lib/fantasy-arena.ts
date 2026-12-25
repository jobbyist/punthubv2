import { useCallback, useEffect, useRef, useState } from "react";

import { arenaRpc } from "@/lib/fantasy-access";
import { runArenaEngine } from "@/lib/fantasy-engine.functions";
import type { ArenaEventType, ArenaPosition, ArenaSport } from "@/lib/fantasy-rules";

export interface ArenaClub {
  slug: string;
  name: string;
  code: string;
  color: string;
  color2: string;
}
export interface ArenaPlayer {
  slug: string;
  club: string;
  name: string;
  position: ArenaPosition;
  price: number;
  shirt: number;
  portrait: string | null;
  last: number | null;
  average: number | null;
}
export interface ArenaMarket {
  clubs: ArenaClub[];
  players: ArenaPlayer[];
}
export interface ArenaSquad {
  players: string[];
  captain: string;
}
export type RoundKind = "league" | "sprint" | "cup";
export interface RoundBrief {
  id: string;
  sport?: ArenaSport;
  kind: RoundKind;
  season: number | null;
  number: number;
  locks_at: string;
  ends_at: string;
  status: "open" | "locked" | "final";
  /** The match clock (see MATCH_LENGTH). Null before kick-off, full time when the matches are over. */
  minute: number | null;
  entered: boolean;
  entries: number;
  fixtures: { home: string; away: string }[];
}
export interface ArenaHome {
  needs_engine: boolean;
  now: string;
  name: string;
  squad: ArenaSquad | null;
  next: RoundBrief | null;
  live: RoundBrief[];
  recent: {
    id: string;
    kind: RoundKind;
    number: number;
    locks_at: string;
    points: number;
    rank: number;
    of: number;
  }[];
  sprint: { id: string | null; locks_at: string; entered: boolean; entries: number };
  season: { number: number; rank: number; points: number; of: number } | null;
}
export interface FeedEvent {
  m: number;
  t: ArenaEventType;
  c: string;
  p: string;
  v: number;
}
export interface RoundFixture {
  home: string;
  away: string;
  home_score: number | null;
  away_score: number | null;
  events: FeedEvent[] | null;
}
export interface RoundRow {
  rank: number;
  name: string;
  house: string | null;
  me: boolean;
  players: string[];
  captain: string;
  points: number;
  /** The player whose card added points to this five, and how many. They are already in `points`. */
  card?: string | null;
  bonus?: number;
}
export interface ArenaRound extends Omit<RoundBrief, "fixtures"> {
  needs_engine: boolean;
  now: string;
  fixtures: RoundFixture[];
  table: RoundRow[];
  player_points: Record<string, number>;
  /** Changes an admin made after the round, newest first, each with its reason. */
  corrections: { action: "added" | "removed"; event: FeedEvent; reason: string; at: string }[];
  can_report: boolean;
  report: { message: string; status: ReportStatus; reply: string | null; at: string } | null;
}
export type ReportStatus = "open" | "corrected" | "stands";
export const REPORT_STATUSES: readonly ReportStatus[] = ["open", "corrected", "stands"];
/** Same limits as public.fantasy_report_round. */
export const REPORT_LENGTH = { min: 5, max: 500 } as const;
export interface SeasonTable {
  season: number;
  latest: number;
  played: number;
  rounds: number;
  table: {
    rank: number;
    name: string;
    me: boolean;
    played: number;
    points: number;
    best: number;
  }[];
}

/** Reads Arena state, first letting the match engine play anything that is waiting. */
export async function readArena<T extends { needs_engine: boolean }>(
  fn: string,
  args?: Record<string, unknown>,
): Promise<T> {
  let state = await arenaRpc<T>(fn, args);
  for (let i = 0; i < 4 && state.needs_engine; i += 1) {
    await runArenaEngine();
    state = await arenaRpc<T>(fn, args);
  }
  // Still waiting after four tries: say the page did not load rather than show a round without its scores.
  if (state.needs_engine) throw new Error("The Arena match engine did not finish.");
  return state;
}

/** Football is what every Arena function answers for by itself, so only the other sports are named. */
export const forSport = (
  sport: ArenaSport,
  args?: Record<string, unknown>,
): Record<string, unknown> | undefined => (sport === "soccer" ? args : { ...args, p_sport: sport });

const markets = new Map<ArenaSport, Promise<ArenaMarket>>();
/** Clubs and players of a sport. Shared by the Arena pages; `fresh` re-reads the scoring averages. */
export function fetchMarket(sport: ArenaSport = "soccer", fresh = false): Promise<ArenaMarket> {
  const known = markets.get(sport);
  if (known && !fresh) return known;
  const market = arenaRpc<ArenaMarket>("fantasy_market", forSport(sport));
  markets.set(sport, market);
  market.catch(() => {
    if (markets.get(sport) === market) markets.delete(sport);
  });
  return market;
}

/** Arena Points as they are shown: whole in football and rugby, one decimal in basketball. */
export const arenaScore = (points: number, sport: ArenaSport = "soccer"): string =>
  sport === "basketball" ? points.toFixed(1) : String(points);

export interface Lookup {
  clubs: Map<string, ArenaClub>;
  players: Map<string, ArenaPlayer>;
}
export const lookup = (m: ArenaMarket): Lookup => ({
  clubs: new Map(m.clubs.map((c) => [c.slug, c])),
  players: new Map(m.players.map((p) => [p.slug, p])),
});

/** Surname only: "T. Radebe" becomes "Radebe". */
export const surname = (p: Pick<ArenaPlayer, "name">) => p.name.replace(/^\S+\.\s+/, "");

/** Known problems get their own words; anything else is "try again". */
export const ARENA_ERRORS = [
  "squad_size",
  "squad_keeper",
  "squad_club",
  "squad_budget",
  "squad_captain",
  "squad_rugby",
  "squad_basketball",
  "no_squad",
  "not_captain",
  "league_not_found",
  "fantasy_no_access",
  "arena_paused",
  "contest_off",
  "report_closed",
  "report_length",
  "arena_pilot_closed",
  "story_not_open",
  "story_not_found",
  "story_run_over",
  "story_not_done",
  "story_bad_choice",
  "story_bad_mode",
  "story_player_locked",
  "story_stat_full",
  "story_not_enough_points",
  "insufficient_credits",
  "fair_use_reached",
  "faceoff_gone",
  "faceoff_unavailable",
  "faceoff_already_open",
  "faceoff_open_limit",
  "faceoff_self",
  "faceoff_bad_call",
  "faceoff_too_late",
  "faceoff_talk_closed",
  "faceoff_talk_slow",
  "cards_closed",
  "card_not_found",
  "card_owned",
  "card_gone",
  "card_not_enough_points",
  "card_price_changed",
] as const;
export function arenaErrorKey(error: unknown): string {
  const message = (error as { message?: string } | null)?.message ?? "";
  return (ARENA_ERRORS as readonly string[]).includes(message)
    ? `errors.${message}`
    : "errors.other";
}

/**
 * Loads on mount and again every `every(data)` milliseconds while the tab is visible; null stops the timer.
 * A failed refresh keeps the last good data on screen and says so through `stale`.
 */
export function useArena<T>(
  load: () => Promise<T>,
  key: string,
  every?: (data: T) => number | null,
) {
  const [state, setState] = useState<{ key: string; data: T | null; failed: boolean }>({
    key,
    data: null,
    failed: false,
  });
  const loadRef = useRef(load);
  const everyRef = useRef(every);
  loadRef.current = load;
  everyRef.current = every;
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      let wait: number | null = null;
      try {
        const data = await loadRef.current();
        if (!live) return;
        setState({ key, data, failed: false });
        wait = everyRef.current?.(data) ?? null;
      } catch (error) {
        console.error("Arena load failed", error);
        if (!live) return;
        setState((s) => ({ key, data: s.key === key ? s.data : null, failed: true }));
        wait = everyRef.current ? 15_000 : null;
      }
      if (wait !== null) timer = setTimeout(next, wait);
    };
    const next = () => {
      if (document.visibilityState === "visible") void run();
      else document.addEventListener("visibilitychange", next, { once: true });
    };
    void run();
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", next);
    };
  }, [key, tick]);

  const data = state.key === key ? state.data : null;
  return { data, failed: state.failed && !data, stale: state.failed && Boolean(data), reload };
}

/** How long to wait before reading a round again: often while it is live, once just after it starts, then never. */
export function roundRefresh(
  r: Pick<ArenaRound, "status" | "locks_at" | "now" | "minute">,
): number | null {
  if (r.status === "final") return null;
  if (r.minute !== null) return 6_000;
  const wait = new Date(r.locks_at).getTime() - new Date(r.now).getTime();
  return Math.min(Math.max(wait + 1_500, 2_000), 10 * 60_000);
}

export interface ArenaExtras {
  cup: {
    id: string | null;
    starts_at: string;
    entered: boolean;
    entries: number;
    live: string | null;
  };
  badges: number;
}
export interface CupSide {
  name: string;
  house: string | null;
  me: boolean;
  points: number | null;
}
export interface CupTie {
  stage: number;
  slot: number;
  a: CupSide;
  b: CupSide;
  winner: "a" | "b" | null;
}
export interface CupState {
  needs_engine: boolean;
  now: string;
  next_at: string;
  cup: {
    id: string;
    number: number;
    starts_at: string;
    status: "open" | "playing" | "final";
    entered: boolean;
    entries: number;
    names: string[] | null;
    stages:
      | {
          stage: number;
          round_id: string;
          locks_at: string;
          status: RoundBrief["status"];
          minute: number | null;
        }[]
      | null;
    ties: CupTie[];
  } | null;
}
export interface MyLeague {
  id: string;
  name: string;
  captain: boolean;
  on: boolean;
  members: number;
  ready: number;
}
export interface LeagueState {
  needs_engine: boolean;
  now: string;
  season: number;
  name: string;
  captain: boolean;
  next_at: string | null;
  round: { id: string; number: number; status: RoundBrief["status"]; minute: number | null } | null;
  matchups: {
    a: string;
    b: string | null;
    mine: boolean;
    a_me: boolean;
    b_me: boolean;
    a_points: number | null;
    b_points: number | null;
  }[];
  table: {
    rank: number;
    name: string;
    me: boolean;
    w: number;
    d: number;
    l: number;
    points: number;
    score: number;
  }[];
}
export interface MyBadges {
  total: number;
  earned: Record<string, string>;
}

/** The owner's milestone badges, in the order of his sheet. `allSports` ones can only be earned once every sport is open. */
export const ARENA_BADGES = [
  { key: "debut" },
  { key: "squad_goals" },
  { key: "centurion", target: 100 },
  { key: "ton_up" },
  { key: "half_century", target: 500 },
  { key: "grand_master", target: 1000 },
  { key: "streak_master" },
  { key: "tactician" },
  { key: "captains_call" },
  { key: "survivor" },
  { key: "arena_legend" },
  { key: "triple_threat", allSports: true },
] as const satisfies readonly { key: string; target?: number; allSports?: boolean }[];
