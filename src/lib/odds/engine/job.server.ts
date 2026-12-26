/**
 * Writes one row per upcoming football match to `fixture_odds`: Puntr's own prices and, where Polymarket has a good
 * enough market, the market-led prices. The database sets every pick's odds from that row.
 *
 * Light on disk: past results are read at most twice a day, Puntr's prices are rewritten only when the ratings
 * change, and market prices only when they move or are half an hour old.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { tickRow, type TickRow } from "@/lib/market/moves";
import { isPolymarketCompetitionEligible } from "@/lib/pfie/markets/competition";

import {
  marketBoard,
  marketTargets,
  ODDS_VERSION,
  type MarketKey,
  type MarketQuote,
} from "./pricing";
import {
  boardPrices,
  expectedGoals,
  fitRatings,
  RATING,
  scoreGrid,
  type Grid,
  type Ratings,
  type ResultRow,
  type TableRow,
} from "./scorelines";

const db = supabaseAdmin as unknown as SupabaseClient;
type Row = Record<string, unknown>;

const HORIZON_DAYS = 21;
const RATINGS_MAX_AGE_MS = 12 * 3600_000;
const MARKET_REWRITE_MS = 30 * 60_000;
const PAGE = 1000;

interface StoredRatings {
  version: string;
  attack: Record<string, number>;
  defence: Record<string, number>;
  sample: Record<string, number>;
  league: Record<string, { home: number; away: number }>;
  average: { home: number; away: number };
}

const round = (n: number, digits: number) => Number(n.toFixed(digits));
const toRecord = (m: Map<string, number>) =>
  Object.fromEntries([...m].map(([k, v]) => [k, round(v, 4)]));

async function loadResults(): Promise<ResultRow[]> {
  const out: ResultRow[] = [];
  const seen = new Set<string>();
  const since = new Date(Date.now() - 3 * 365 * 86_400_000).toISOString();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("completed_matches")
      .select("id,competition,home,away,kickoff_at,home_score,away_score")
      .gte("kickoff_at", since)
      .order("kickoff_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error("Past results: " + error.message);
    for (const r of (data ?? []) as Row[]) {
      const key = [r["home"], r["away"], String(r["kickoff_at"]).slice(0, 10)]
        .join("|")
        .toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        competition: String(r["competition"]),
        home: String(r["home"]),
        away: String(r["away"]),
        kickoffAt: Date.parse(String(r["kickoff_at"])),
        homeScore: Number(r["home_score"]),
        awayScore: Number(r["away_score"]),
      });
    }
    if ((data ?? []).length < PAGE) return out;
  }
}

/** Domestic league tables. Continental ones are left out: opponents there are too uneven to call average. */
async function loadTables(): Promise<TableRow[]> {
  const { data, error } = await db
    .from("league_standings")
    .select("competition,season,team,played,goals_for,goals_against")
    .limit(PAGE);
  if (error) {
    // Ratings from results alone are still usable.
    console.error("odds: league tables unavailable", error.message);
    return [];
  }
  const rows = (data ?? []) as Row[];
  const latest = new Map<string, string>();
  for (const r of rows) {
    const c = String(r["competition"]);
    if (String(r["season"]) > (latest.get(c) ?? "")) latest.set(c, String(r["season"]));
  }
  return rows
    .filter(
      (r) =>
        !/^(UEFA|CAF)\b/.test(String(r["competition"])) &&
        String(r["season"]) === latest.get(String(r["competition"])) &&
        Number(r["played"]) > 0 &&
        r["goals_for"] !== null &&
        r["goals_against"] !== null,
    )
    .map((r) => ({
      competition: String(r["competition"]),
      team: String(r["team"]),
      played: Number(r["played"]),
      goalsFor: Number(r["goals_for"]),
      goalsAgainst: Number(r["goals_against"]),
    }));
}

async function loadRatings(now: number): Promise<{ ratings: Ratings; at: string }> {
  const { data } = await db
    .from("odds_ratings")
    .select("ratings,computed_at")
    .eq("id", 1)
    .maybeSingle();
  const stored = data?.ratings as StoredRatings | undefined;
  if (
    stored?.version === ODDS_VERSION &&
    now - Date.parse(String(data?.computed_at)) < RATINGS_MAX_AGE_MS
  )
    return {
      at: String(data?.computed_at),
      ratings: {
        attack: new Map(Object.entries(stored.attack)),
        defence: new Map(Object.entries(stored.defence)),
        sample: new Map(Object.entries(stored.sample)),
        league: new Map(Object.entries(stored.league)),
        average: stored.average,
      },
    };
  const [results, tables] = await Promise.all([loadResults(), loadTables()]);
  const ratings = fitRatings(results, now, RATING, tables);
  const at = new Date(now).toISOString();
  const body: StoredRatings = {
    version: ODDS_VERSION,
    attack: toRecord(ratings.attack),
    defence: toRecord(ratings.defence),
    sample: toRecord(ratings.sample),
    league: Object.fromEntries(ratings.league),
    average: ratings.average,
  };
  const { error } = await db.from("odds_ratings").upsert({ id: 1, ratings: body, computed_at: at });
  if (error) throw new Error("Ratings: " + error.message);
  return { ratings, at };
}

const num = (v: unknown): number | null => {
  const n = v === null || v === undefined ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Latest Polymarket quotes per fixture. */
async function loadQuotes(fixtureIds: string[]): Promise<Map<string, MarketQuote[]>> {
  const out = new Map<string, MarketQuote[]>();
  if (!fixtureIds.length) return out;
  const { data, error } = await db.rpc("odds_market_quotes", { p_fixture_ids: fixtureIds });
  if (error) throw new Error("Market quotes: " + error.message);
  for (const r of (data ?? []) as Row[]) {
    const id = String(r["fixture_id"]);
    const list = out.get(id) ?? [];
    list.push({
      key: String(r["selection_key"]) as MarketKey,
      bid: num(r["bid"]),
      bidSize: num(r["bid_size"]),
      ask: num(r["ask"]),
      askSize: num(r["ask_size"]),
      observedAt: String(r["observed_at"]),
    });
    out.set(id, list);
  }
  return out;
}

const compact = (grid: Grid) => grid.map((x) => round(x, 7));
const samePrices = (a: Record<string, number> | null | undefined, b: Record<string, number>) =>
  Boolean(a) && Object.keys(b).every((k) => a?.[k] === b[k]);

export interface PricingReport {
  fixtures: number;
  own: number;
  market: number;
  written: number;
  /** Matches where a club has almost no results or table behind it: usually a cup side, or a spelling to join. */
  thin: string[];
  /** Market Moves and Beat the market: stored price points, scored picks and alerts sent. */
  followUp?: unknown;
}

export async function priceFixtures(now = Date.now()): Promise<PricingReport> {
  const { data: fixtureData, error: fixtureError } = await db
    .from("fixtures")
    .select("id,competition,home,away,kickoff_at")
    .eq("sport", "soccer")
    .eq("status", "scheduled")
    .gt("kickoff_at", new Date(now).toISOString())
    .lt("kickoff_at", new Date(now + HORIZON_DAYS * 86_400_000).toISOString())
    .order("kickoff_at", { ascending: true })
    .limit(PAGE);
  if (fixtureError) throw new Error("Fixtures: " + fixtureError.message);
  const fixtures = (fixtureData ?? []) as Row[];
  const report: PricingReport = {
    fixtures: fixtures.length,
    own: 0,
    market: 0,
    written: 0,
    thin: [],
  };
  if (!fixtures.length) {
    // Matches that have just kicked off still need their picks compared with the closing price.
    const { error } = await db.rpc("market_tick", { p_rows: [] });
    if (error) console.error("odds: market follow-up failed", error.message);
    return report;
  }
  const ids = fixtures.map((f) => String(f["id"]));

  const { ratings, at } = await loadRatings(now);
  const { data: storedData, error: storedError } = await db
    .from("fixture_odds")
    .select("fixture_id,own_grid,own_at,market_prices,market_at,teams")
    .in("fixture_id", ids);
  if (storedError) throw new Error("Stored prices: " + storedError.message);
  const stored = new Map(((storedData ?? []) as Row[]).map((r) => [String(r["fixture_id"]), r]));
  // The Betway Premiership and any competition off the allowlist use Puntr's own prices only.
  const quotes = await loadQuotes(
    fixtures
      .filter((f) => isPolymarketCompetitionEligible(String(f["competition"])))
      .map((f) => String(f["id"])),
  ).catch((error: unknown) => {
    // Puntr's own prices must still be written when the market cannot be read.
    console.error("odds: market quotes unavailable", error);
    return new Map<string, MarketQuote[]>();
  });

  const own: Row[] = [];
  const market: Row[] = [];
  const ticks: TickRow[] = [];
  for (const f of fixtures) {
    const id = String(f["id"]);
    const before = stored.get(id);
    const teams = `${String(f["home"])}|${String(f["away"])}`;
    let grid = (before?.["own_grid"] as Grid | null) ?? null;
    if (
      !grid ||
      before?.["own_at"] === null ||
      Date.parse(String(before?.["own_at"])) !== Date.parse(at) ||
      before?.["teams"] !== teams
    ) {
      const goals = expectedGoals(ratings, {
        competition: String(f["competition"]),
        home: String(f["home"]),
        away: String(f["away"]),
      });
      if (goals.sample < 4) report.thin.push(`${String(f["home"])} v ${String(f["away"])}`);
      grid = compact(scoreGrid(goals.home, goals.away));
      own.push({
        fixture_id: id,
        teams,
        own_grid: grid,
        own_prices: boardPrices(grid),
        own_at: at,
        home_goals: round(goals.home, 3),
        away_goals: round(goals.away, 3),
        sample: round(goals.sample, 1),
        version: ODDS_VERSION,
      });
    }
    report.own += 1;
    const targets = marketTargets(quotes.get(id) ?? [], now);
    if (!targets) continue;
    const board = marketBoard(grid, targets);
    if (!board.covers.length) continue;
    report.market += 1;
    ticks.push(
      tickRow(
        id,
        board.prices,
        before?.["market_prices"] as Record<string, number> | null | undefined,
        before?.["market_at"] as string | null | undefined,
        now,
      ),
    );
    const moved = !samePrices(
      before?.["market_prices"] as Record<string, number> | null,
      board.prices,
    );
    const old = now - Date.parse(String(before?.["market_at"] ?? 0)) > MARKET_REWRITE_MS;
    if (moved || old || !before?.["market_at"])
      market.push({
        fixture_id: id,
        market_grid: compact(board.grid),
        market_prices: board.prices,
        market_covers: board.covers,
        market_at: new Date(now).toISOString(),
      });
  }
  // Own rows first: a market row is only ever added to a match that already has Puntr's prices.
  for (const batch of [own, market])
    for (let i = 0; i < batch.length; i += 200) {
      const { error } = await db
        .from("fixture_odds")
        .upsert(batch.slice(i, i + 200), { onConflict: "fixture_id" });
      if (error) throw new Error("Prices: " + error.message);
    }
  report.written = own.length + market.length;
  // Prices come first: if this part fails, picks still have their odds.
  const { data: followUp, error: followUpError } = await db.rpc("market_tick", { p_rows: ticks });
  if (followUpError) console.error("odds: market follow-up failed", followUpError.message);
  else report.followUp = followUp;
  return report;
}
