import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { demoAnswer } from "@/lib/market/demo";
import type { MatchMoves } from "@/lib/market/moves";
import type { Week } from "@/lib/market/week";

/** The three features that read the market's prices. Each has its own switch in Admin > Market features. */
export const MARKET_FEATURES = ["market_moves", "beat_market", "market_week"] as const;
export type MarketFeature = (typeof MARKET_FEATURES)[number];

/** These functions are typed here, not from the generated types, so every call goes through one place. */
export async function marketRpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  void supabase;
  void (null as unknown as SupabaseClient);
  return demoAnswer(fn, args) as T;
}

export interface MarketAccess {
  /** What this visitor can open. Admins see a feature while it is being tried out. */
  open: MarketFeature[];
  /** What is open to every member. */
  everyone: MarketFeature[];
  /** Alerts and the breakdown need Pro. Off by default. */
  pro_required: boolean;
  pro: boolean;
  sponsor: string | null;
}
const CLOSED: MarketAccess = {
  open: [],
  everyone: [],
  pro_required: false,
  pro: true,
  sponsor: null,
};

/**
 * What every reader sees the same comes from one shared copy at /api/market, kept by the CDN, so page views don't reach
 * the database. While only admins can open a feature, their own browser asks the database instead.
 */
export type SharedView = "access" | "moves" | "week";
export const SHARED_RPC = {
  access: "market_features",
  moves: "market_moves",
  week: "market_week",
} as const satisfies Record<SharedView, string>;

async function shared<T>(view: SharedView, start?: string): Promise<T> {
  return demoAnswer(SHARED_RPC[view], start ? { p_start: start } : undefined) as T;
  // eslint-disable-next-line no-unreachable
  const res = await fetch(`/api/market?view=${view}${start ? `&start=${start}` : ""}`);
  if (!res.ok) throw new Error(`market ${view}: ${res.status}`);
  return (await res.json()) as T;
}

const FRESH_MS = 5 * 60_000;
const known = new Map<string, { at: number; answer: Promise<MarketAccess> }>();
function accessFor(viewer: "public" | string): Promise<MarketAccess> {
  const hit = known.get(viewer);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.answer;
  const answer =
    viewer === "public" && typeof window !== "undefined"
      ? shared<MarketAccess>("access")
      : marketRpc<MarketAccess>("market_features");
  known.set(viewer, { at: Date.now(), answer });
  answer.catch(() => known.delete(viewer));
  return answer;
}

/** What is open to every member, for How it works, the roadmap and the homepage. No answer counts as closed. */
export const openMarketFeatures = (): Promise<readonly MarketFeature[]> =>
  accessFor("public").then(
    (access) => access.everyone,
    () => [],
  );

/** Which market features this visitor can open; null until known. No answer counts as closed. */
export function useMarketAccess(when = true): MarketAccess | null {
  const { user, isAdmin, loading } = useSession();
  const viewer = user?.id ?? "guest";
  const [state, setState] = useState<{ viewer: string; access: MarketAccess } | null>(null);
  useEffect(() => {
    if (loading || !when) return;
    let live = true;
    const ask = async () => {
      if (isAdmin) return accessFor(viewer);
      const access = await accessFor("public");
      // Only when something is Pro does it matter who is asking.
      return access.pro_required && viewer !== "guest" ? accessFor(viewer) : access;
    };
    void ask()
      .catch(() => CLOSED)
      .then((access) => live && setState({ viewer, access }));
    return () => {
      live = false;
    };
  }, [viewer, isAdmin, loading, when]);
  return state?.viewer === viewer ? state.access : null;
}

/** For a public page's first HTML: is it open to everyone? Slow or failed counts as no, so it stays out of search. */
export async function marketOpenToAll(feature: MarketFeature): Promise<boolean> {
  try {
    const access = await Promise.race([
      accessFor("public"),
      new Promise<null>((done) => setTimeout(() => done(null), 2500)),
    ]);
    return access?.everyone.includes(feature) ?? false;
  } catch {
    return false;
  }
}

/** Every coming match with market prices. */
export const fetchMoves = (access: MarketAccess | null) =>
  (access?.everyone.includes("market_moves")
    ? shared<MatchMoves[] | null>("moves")
    : marketRpc<MatchMoves[] | null>("market_moves")
  ).then((rows) => rows ?? []);

export interface AlertChoices {
  enabled: boolean;
  points: 2 | 3 | 5;
  scope: "followed" | "all";
  /** Soccer teams this member follows. */
  follows: number;
  /** A phone or browser is set up for notifications. */
  phone: boolean;
  /** Matchday messages are allowed in the notification settings. */
  matchday: boolean;
  allowed: boolean;
}
export const fetchAlerts = () => marketRpc<AlertChoices | null>("market_my_alerts");
export const saveAlerts = (c: Pick<AlertChoices, "enabled" | "points" | "scope">) =>
  marketRpc<void>("market_save_alerts", {
    p_enabled: c.enabled,
    p_points: c.points,
    p_scope: c.scope,
  });

export interface BoardRow {
  rank: number;
  user_id: string;
  username: string;
  calls: number;
  ahead: number;
  average: number;
}
export interface Board {
  month: string;
  min_calls: number;
  min_members: number;
  qualified: number;
  members: BoardRow[];
  ai: BoardRow[];
  me: { calls: number; ahead: number; average: number; rank: number | null } | null;
}
export const fetchBoard = (month?: string) =>
  marketRpc<Board | null>("market_board", month ? { p_month: month } : undefined);

export interface Call {
  prediction_id: string;
  fixture_id: string;
  home: string;
  away: string;
  competition: string;
  market: string;
  selection: string;
  kickoff_at: string;
  was: number;
  now: number;
  points: number;
}
export interface MyCalls {
  latest: Call[];
  allowed: boolean;
  breakdown: { kind: "league" | "timing"; key: string; calls: number; average: number }[] | null;
}
export const fetchMyCalls = (fixtureId?: string) =>
  marketRpc<MyCalls | null>("market_my_calls", fixtureId ? { p_fixture_id: fixtureId } : undefined);

export interface WeekPage {
  week: Week | null;
  number: number | null;
  /** The Newsroom story, once it is out. */
  article: string | null;
  weeks: string[];
  so_far: Week | null;
}
export const fetchWeek = (access: MarketAccess | null, start?: string) =>
  access?.everyone.includes("market_week")
    ? shared<WeekPage | null>("week", start)
    : marketRpc<WeekPage | null>("market_week", start ? { p_start: start } : undefined);

export interface MyWeek {
  picks: number;
  right: number;
  market: number;
}
export const fetchMyWeek = (start: string) =>
  marketRpc<MyWeek | null>("market_my_week", { p_start: start });
