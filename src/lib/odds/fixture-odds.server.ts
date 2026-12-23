/**
 * Odds for a short list of matches, every market: Polymarket where it has a fresh, complete market, a Puntr estimate
 * for the rest (see fair.ts). Reads only stored prices, model outputs and league tables; no member data.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { MATCH_MODEL_VERSION } from "@/lib/match/model-v2";
import { evaluateIndicativePolymarketEligibility } from "@/lib/pfie/markets/eligibility";
import { polymarketDisplayEnabled } from "@/lib/pfie/markets/provider.server";
import { resolveTeam } from "@/lib/pfie/teams";

import {
  fixtureOdds,
  goalsFromTable,
  type FixtureOdds,
  type OddsInputs,
  type TableLine,
} from "./fair";

type Row = Record<string, unknown>;
const db = supabaseAdmin as unknown as SupabaseClient;
const list = (v: unknown): Row[] => (Array.isArray(v) ? (v as Row[]) : []);
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

export const MAX_ODDS_FIXTURES = 30;

/** Which market and selection a stored Polymarket outcome prices. "Over" and "yes" sit in the yes position. */
export function outcomeSlot(
  marketType: string,
  selectionKey: string,
  outcomeKey: string,
): { market: "1X2" | "OU15" | "OU25" | "OU35" | "BTTS"; selection: string } | null {
  if (marketType === "match_result")
    return outcomeKey === "yes" && ["home", "draw", "away"].includes(selectionKey)
      ? { market: "1X2", selection: selectionKey }
      : null;
  if (marketType === "both_teams_to_score")
    return outcomeKey === "yes" || outcomeKey === "no"
      ? { market: "BTTS", selection: outcomeKey }
      : null;
  if (marketType === "total_goals") {
    const m = /^(over|under)_([123])_5$/.exec(selectionKey);
    if (!m) return null;
    const market = `OU${m[2]}5` as "OU15" | "OU25" | "OU35";
    const yes = m[1]!;
    return { market, selection: outcomeKey === "yes" ? yes : yes === "over" ? "under" : "over" };
  }
  return null;
}

async function polymarketChances(ids: string[]) {
  const out = new Map<
    string,
    { prices: NonNullable<OddsInputs["polymarket"]>; updatedAt: string }
  >();
  if (!(await polymarketDisplayEnabled())) return out;
  const { data: events } = await db
    .from("pfie_market_events")
    .select("id,fixture_id")
    .eq("provider_key", "polymarket")
    .in("fixture_id", ids)
    .eq("is_active", true)
    .eq("is_closed", false)
    .eq("is_archived", false);
  const fixtureOf = new Map(list(events).map((e) => [String(e["id"]), String(e["fixture_id"])]));
  if (!fixtureOf.size) return out;
  const { data: markets } = await db
    .from("pfie_markets")
    .select("id,event_id,market_type,selection_key,status,accepting_orders,enable_order_book")
    .in("event_id", [...fixtureOf.keys()])
    .limit(1000);
  const marketById = new Map(list(markets).map((m) => [String(m["id"]), m]));
  if (!marketById.size) return out;
  // Long id lists are split so the request address stays short.
  const marketIds = [...marketById.keys()];
  const outcomes: Row[] = [];
  for (let i = 0; i < marketIds.length; i += 100) {
    const { data } = await db
      .from("pfie_market_outcomes")
      .select("id,market_id,outcome_key")
      .in("market_id", marketIds.slice(i, i + 100));
    outcomes.push(...list(data));
  }
  const outcomeById = new Map(outcomes.map((o) => [String(o["id"]), o]));
  const outcomeIds = [...outcomeById.keys()];
  for (let i = 0; i < outcomeIds.length; i += 100) {
    const { data } = await db
      .from("pfie_latest_market_observations")
      .select(
        "market_outcome_id,source_timestamp,observed_at,best_bid_price,best_bid_size,best_ask_price,best_ask_size,midpoint_price",
      )
      .in("market_outcome_id", outcomeIds.slice(i, i + 100));
    for (const o of list(data)) {
      const outcome = outcomeById.get(String(o["market_outcome_id"]));
      const market = marketById.get(String(outcome?.["market_id"] ?? ""));
      const fixtureId = market && fixtureOf.get(String(market["event_id"]));
      const slot =
        market &&
        outcomeSlot(
          String(market["market_type"]),
          String(market["selection_key"]),
          String(outcome!["outcome_key"]),
        );
      if (!market || !fixtureId || !slot) continue;
      const check = evaluateIndicativePolymarketEligibility({
        marketStatus: market["status"] === "active" ? "active" : "suspended",
        acceptingOrders: market["accepting_orders"] === true,
        enableOrderBook: market["enable_order_book"] === true,
        sourceTimestamp: String(o["source_timestamp"] ?? ""),
        observedAt: String(o["observed_at"] ?? ""),
        bestBidPrice: num(o["best_bid_price"]),
        bestBidSize: num(o["best_bid_size"]),
        bestAskPrice: num(o["best_ask_price"]),
        bestAskSize: num(o["best_ask_size"]),
        midpointPrice: num(o["midpoint_price"]),
        spread: null,
        volume24h: null,
        liquidity: null,
      });
      if (!check.isEligible || check.selectedPrice === null) continue;
      const entry = out.get(fixtureId) ?? { prices: {}, updatedAt: "" };
      (entry.prices[slot.market] ??= {})[slot.selection] = check.selectedPrice;
      const at = String(o["source_timestamp"]);
      if (at > entry.updatedAt) entry.updatedAt = at;
      out.set(fixtureId, entry);
    }
  }
  return out;
}

async function modelInputs(ids: string[]) {
  const { data } = await db
    .from("pfie_match_model_predictions")
    .select("fixture_id,probabilities,expected_goals,predicted_at")
    .in("fixture_id", ids)
    .eq("model_version", MATCH_MODEL_VERSION)
    .order("predicted_at", { ascending: false })
    .limit(500);
  const out = new Map<string, { input: NonNullable<OddsInputs["model"]>; at: string }>();
  for (const r of list(data)) {
    const id = String(r["fixture_id"]);
    if (out.has(id)) continue;
    const p = (r["probabilities"] ?? {}) as Row;
    const g = (r["expected_goals"] ?? {}) as Row;
    const v = [p["home"], p["draw"], p["away"], g["home"], g["away"]].map(num);
    if (v.some((n) => n === null || n <= 0)) continue;
    out.set(id, {
      input: {
        chances: { home: v[0]!, draw: v[1]!, away: v[2]! },
        goals: { home: v[3]!, away: v[4]! },
      },
      at: String(r["predicted_at"]),
    });
  }
  return out;
}

export async function getFixtureOdds(
  fixtureIds: readonly string[],
): Promise<Record<string, FixtureOdds>> {
  const ids = [...new Set(fixtureIds)]
    .filter((id) => /^[0-9a-f-]{36}$/i.test(id))
    .slice(0, MAX_ODDS_FIXTURES);
  if (!ids.length) return {};
  const { data: fixtureData, error } = await db
    .from("fixtures")
    .select("id,competition,home,away")
    .in("id", ids)
    .eq("sport", "soccer")
    .eq("status", "scheduled")
    .gt("kickoff_at", new Date().toISOString());
  if (error) throw new Error("Unable to load fixtures: " + error.message);
  const fixtures = list(fixtureData);
  if (!fixtures.length) return {};
  const open = fixtures.map((f) => String(f["id"]));
  const [prices, models] = await Promise.all([polymarketChances(open), modelInputs(open)]);

  // League tables are only needed for matches with neither a model output nor a price.
  const bare = fixtures.filter((f) => {
    const id = String(f["id"]);
    return !models.has(id) && !prices.get(id)?.prices["1X2"];
  });
  const tables = new Map<string, (TableLine & { team: string })[]>();
  if (bare.length) {
    const { data } = await db
      .from("league_standings")
      .select("competition,team,played,goals_for,goals_against")
      .in("competition", [...new Set(bare.map((f) => String(f["competition"])))])
      .limit(1000);
    for (const r of list(data)) {
      const key = String(r["competition"]);
      const rows = tables.get(key) ?? [];
      rows.push({
        team: String(r["team"]),
        played: num(r["played"]) ?? 0,
        goals_for: num(r["goals_for"]) ?? 0,
        goals_against: num(r["goals_against"]) ?? 0,
      });
      tables.set(key, rows);
    }
  }

  const out: Record<string, FixtureOdds> = {};
  for (const f of fixtures) {
    const id = String(f["id"]);
    const price = prices.get(id);
    const model = models.get(id);
    const table = tables.get(String(f["competition"]));
    const names = table?.map((r) => r.team) ?? [];
    const line = (team: string) => {
      const name = table ? resolveTeam(team, names) : null;
      return name && name !== "ambiguous" ? table!.find((r) => r.team === name) : undefined;
    };
    const home = line(String(f["home"]));
    const away = line(String(f["away"]));
    const result = fixtureOdds({
      ...(price ? { polymarket: price.prices } : {}),
      model: model?.input ?? null,
      table: table && home && away ? goalsFromTable(home, away, table) : null,
      updatedAt: price?.updatedAt || model?.at || null,
    });
    if (result) out[id] = result;
  }
  return out;
}
