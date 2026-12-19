import { supabase } from "@/integrations/supabase/client";
import type { UpcomingFixture } from "@/lib/fixtures";
import { fetchFollowingIds } from "@/lib/member-follows";

export interface FixtureRow extends UpcomingFixture {
  home_score: number | null;
  away_score: number | null;
}

export interface PickRow {
  id: string;
  user_id: string;
  fixture_id: string;
  market: string;
  selection: string;
  line: number | null;
  odds: number;
  /** Market reference price when the pick was posted (null when there was none). */
  reference_odds: number | null;
  /** Odds more than 25% above the reference: rankings and units use the lower price. */
  odds_unverified: boolean | null;
  confidence: number;
  reasoning: string | null;
  created_at: string;
  hash: string;
  username: string | null;
  founding_number: number | null;
  is_ai_participant: boolean;
  result: "won" | "lost" | "void" | null;
  units: number | null;
}

const FIXTURE_COLUMNS =
  "id, sport, competition, home, away, kickoff_at, status, home_score, away_score, pick_points, status_reason, status_sources";
const PICK_COLUMNS =
  "id, user_id, fixture_id, market, selection, line, odds, reference_odds, odds_unverified, confidence, reasoning, created_at, hash";

export async function fetchFixture(id: string): Promise<FixtureRow | null> {
  const { data, error } = await supabase
    .from("fixtures")
    .select(FIXTURE_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as FixtureRow | null) ?? null;
}

/** Adds usernames, Founding numbers and results to raw picks. Everything read here is public. */
async function decorate(
  rows: Omit<PickRow, "username" | "founding_number" | "is_ai_participant" | "result" | "units">[],
): Promise<PickRow[]> {
  if (rows.length === 0) return [];
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const ids = rows.map((r) => r.id);
  const [{ data: profiles }, { data: results }] = await Promise.all([
    supabase
      .from("public_profiles")
      .select("id, username, founding_number, is_ai_participant")
      .in("id", userIds),
    supabase
      .from("prediction_results")
      .select("prediction_id, result, units")
      .in("prediction_id", ids),
  ]);
  const byUser = new Map((profiles ?? []).map((p) => [p.id, p]));
  const byPick = new Map((results ?? []).map((r) => [r.prediction_id, r]));
  return rows.map((r) => {
    const p = byUser.get(r.user_id);
    const res = byPick.get(r.id);
    return {
      ...r,
      username: p?.username ?? null,
      founding_number: p?.founding_number ?? null,
      is_ai_participant: p?.is_ai_participant === true,
      result: (res?.result as PickRow["result"]) ?? null,
      units: res?.units ?? null,
    };
  });
}

type RawPick = Omit<
  PickRow,
  "username" | "founding_number" | "is_ai_participant" | "result" | "units"
>;

/** Every visible (not hidden by moderation) pick on one match, oldest first. */
export async function fetchPicksForFixture(fixtureId: string): Promise<PickRow[]> {
  const { data, error } = await supabase
    .from("visible_predictions")
    .select(PICK_COLUMNS)
    .eq("fixture_id", fixtureId)
    .order("seq", { ascending: true })
    .limit(500);
  if (error) throw error;
  return decorate((data ?? []) as unknown as RawPick[]);
}

export interface FeedPick extends PickRow {
  fixture: FixtureRow | null;
}

export type FeedSort = "new" | "top" | "mine" | "following";

/** Community feed tabs, in order. Keys used through templates: community `tabs.*` and `feed.empty.*` (tested). */
export const FEED_SORTS: readonly FeedSort[] = ["new", "following", "top", "mine"];

/** Monday of the current week in Johannesburg as YYYY-MM-DD, the key weekly_leaderboard uses. */
export function currentWeekStart(now: Date = new Date()): string {
  const sast = new Date(now.getTime() + 2 * 3600 * 1000);
  const day = (sast.getUTCDay() + 6) % 7;
  sast.setUTCDate(sast.getUTCDate() - day);
  return sast.toISOString().slice(0, 10);
}

/** Follow ids per request: keeps the query string well under gateway URL limits. */
export const FOLLOW_BATCH = 100;

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Newest-first merge of several newest-first pages, trimmed to `limit`. */
export function mergeNewest<T extends { created_at: string }>(pages: T[][], limit: number): T[] {
  return pages
    .flat()
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))
    .slice(0, limit);
}

/** Latest locked picks across all matches. "top" limits to this week's leading tipsters by units. */
export async function fetchFeed(opts: {
  sort: FeedSort;
  userId?: string | undefined;
  before?: string | undefined;
  limit?: number;
}): Promise<FeedPick[]> {
  const limit = opts.limit ?? 20;
  const base = () => {
    let query = supabase
      .from("visible_predictions")
      .select(PICK_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (opts.before) query = query.lt("created_at", opts.before);
    return query;
  };
  let q = base();
  let rows: unknown[] | null = null;

  if (opts.sort === "mine") {
    if (!opts.userId) return [];
    q = q.eq("user_id", opts.userId);
  } else if (opts.sort === "following") {
    // userId is the signed-in member here: their own follow rows are the only ones they can read.
    if (!opts.userId) return [];
    const ids = await fetchFollowingIds(opts.userId);
    if (ids.length === 0) return [];
    // Up to 500 ids would overflow the request URL, so read in batches and keep the newest `limit` overall.
    const pages = await Promise.all(
      chunk(ids, FOLLOW_BATCH).map(async (batch) => {
        const { data, error } = await base().in("user_id", batch);
        if (error) throw error;
        return (data ?? []) as unknown as { created_at: string }[];
      }),
    );
    rows = mergeNewest(pages, limit);
  } else if (opts.sort === "top") {
    const { data: leaders } = await supabase
      .from("weekly_leaderboard")
      .select("user_id")
      .eq("week_start", currentWeekStart())
      .order("units", { ascending: false })
      .limit(10);
    const ids = (leaders ?? []).map((l) => l.user_id).filter((x): x is string => !!x);
    if (ids.length === 0) return [];
    q = q.in("user_id", ids);
  }

  if (rows === null) {
    const { data, error } = await q;
    if (error) throw error;
    rows = data ?? [];
  }
  const picks = await decorate(rows as unknown as RawPick[]);
  const fixtureIds = [...new Set(picks.map((p) => p.fixture_id))];
  const { data: fixtures } = await supabase
    .from("fixtures")
    .select(FIXTURE_COLUMNS)
    .in("id", fixtureIds);
  const byId = new Map((fixtures ?? []).map((f) => [f.id, f as FixtureRow]));
  return picks.map((p) => ({ ...p, fixture: byId.get(p.fixture_id) ?? null }));
}
