import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { isPolymarketCompetitionEligible } from "./competition";
import {
  evaluatePolymarketEligibility,
  evaluateIndicativePolymarketEligibility,
  probabilityToDecimalEquivalent,
  POLYMARKET_ELIGIBILITY_THRESHOLDS,
} from "./eligibility";
import { OddsProviderRegistry } from "./provider";
import type {
  OddsFixtureRef,
  OddsProvider,
  OddsProviderQuote,
  PolymarketMarketType,
} from "./types";

type Row = Record<string, unknown>;
const db = supabaseAdmin as unknown as SupabaseClient;

function rows(value: unknown): Row[] {
  return Array.isArray(value)
    ? value.filter((item): item is Row => !!item && typeof item === "object")
    : [];
}

function number(value: unknown): number | null {
  const parsed =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function fresh(sourceTimestamp: string, observedAt: string, nowMs = Date.now()): boolean {
  const sourceMs = Date.parse(sourceTimestamp);
  const observedMs = Date.parse(observedAt);
  return (
    Number.isFinite(sourceMs) &&
    Number.isFinite(observedMs) &&
    nowMs - sourceMs <= POLYMARKET_ELIGIBILITY_THRESHOLDS.maxSourceAgeMs &&
    nowMs - observedMs <= POLYMARKET_ELIGIBILITY_THRESHOLDS.maxObservationAgeMs &&
    sourceMs - nowMs <= POLYMARKET_ELIGIBILITY_THRESHOLDS.maxFutureClockSkewMs &&
    observedMs - nowMs <= POLYMARKET_ELIGIBILITY_THRESHOLDS.maxFutureClockSkewMs
  );
}

export async function polymarketDisplayEnabled(): Promise<boolean> {
  const { data, error } = await db
    .from("pfie_market_providers")
    .select(
      "enabled,data_rights_status,rights_evidence_url,rights_reviewed_at,rights_reviewed_by,collection_approved,storage_approved,display_approved,attribution_approved,retention_approved,redistribution_approved",
    )
    .eq("provider_key", "polymarket")
    .maybeSingle();
  if (error || !data) return false;
  const row = data as unknown as Row;
  return (
    row["enabled"] === true &&
    row["data_rights_status"] === "approved" &&
    Boolean(row["rights_evidence_url"]) &&
    Boolean(row["rights_reviewed_at"]) &&
    Boolean(row["rights_reviewed_by"]) &&
    row["collection_approved"] === true &&
    row["storage_approved"] === true &&
    row["display_approved"] === true &&
    row["attribution_approved"] === true &&
    row["retention_approved"] === true &&
    row["redistribution_approved"] === true
  );
}

export class PolymarketOddsProvider implements OddsProvider {
  readonly key = "polymarket";
  readonly displayName = "Polymarket";
  readonly sourceKind = "prediction_market" as const;

  supportsCompetition(competition: string): boolean {
    return isPolymarketCompetitionEligible(competition);
  }

  async getQuotes(
    fixtures: readonly OddsFixtureRef[],
    options?: { marketTypes?: readonly PolymarketMarketType[] },
  ): Promise<OddsProviderQuote[]> {
    if (!(await polymarketDisplayEnabled())) return [];
    const supported = fixtures.filter(
      (fixture) => fixture.sport === "soccer" && this.supportsCompetition(fixture.competition),
    );
    if (!supported.length) return [];

    const fixtureById = new Map(supported.map((fixture) => [fixture.fixtureId, fixture]));
    const { data: eventData, error: eventError } = await db
      .from("pfie_market_events")
      .select("id,fixture_id")
      .eq("provider_key", "polymarket")
      .eq("is_active", true)
      .eq("is_closed", false)
      .eq("is_archived", false)
      .in("fixture_id", [...fixtureById.keys()]);
    if (eventError)
      throw new Error("Unable to load Polymarket fixture events: " + eventError.message);
    const events = rows(eventData);
    if (!events.length) return [];

    const eventIds = events.map((event) => String(event["id"]));
    const fixtureForEvent = new Map(
      events.map((event) => [String(event["id"]), String(event["fixture_id"])]),
    );
    const { data: marketData, error: marketError } = await db
      .from("pfie_markets")
      .select("id,event_id,market_type,selection_key,status,accepting_orders,enable_order_book")
      .in("event_id", eventIds)
      .eq("status", "active")
      .eq("accepting_orders", true)
      .eq("enable_order_book", true);
    if (marketError) throw new Error("Unable to load Polymarket markets: " + marketError.message);
    const markets = rows(marketData).filter((market) => {
      const type = String(market["market_type"]) as PolymarketMarketType;
      return !options?.marketTypes?.length || options.marketTypes.includes(type);
    });
    if (!markets.length) return [];

    const marketIds = markets.map((market) => String(market["id"]));
    const marketById = new Map(markets.map((market) => [String(market["id"]), market]));
    const { data: outcomeData, error: outcomeError } = await db
      .from("pfie_market_outcomes")
      .select("id,market_id,outcome_key")
      .in("market_id", marketIds)
      .eq("outcome_key", "yes");
    if (outcomeError)
      throw new Error("Unable to load Polymarket outcomes: " + outcomeError.message);
    const outcomes = rows(outcomeData);
    if (!outcomes.length) return [];

    const outcomeIds = outcomes.map((outcome) => String(outcome["id"]));
    const { data: observationData, error: observationError } = await db
      .from("pfie_latest_market_observations")
      .select(
        "market_outcome_id,source_timestamp,observed_at,best_bid_price,best_bid_size,best_ask_price,best_ask_size,midpoint_price,spread,volume_24h,liquidity,selected_price,decimal_equivalent,is_eligible",
      )
      .in("market_outcome_id", outcomeIds)
      .eq("is_eligible", true);
    if (observationError)
      throw new Error(
        "Unable to load eligible Polymarket observations: " + observationError.message,
      );
    const observationByOutcome = new Map(
      rows(observationData).map((observation) => [
        String(observation["market_outcome_id"]),
        observation,
      ]),
    );

    const quotes: OddsProviderQuote[] = [];
    for (const outcome of outcomes) {
      const observation = observationByOutcome.get(String(outcome["id"]));
      if (!observation) continue;
      const market = marketById.get(String(outcome["market_id"]));
      if (!market) continue;
      const eventId = String(market["event_id"]);
      const fixtureId = fixtureForEvent.get(eventId);
      const fixture = fixtureId ? fixtureById.get(fixtureId) : undefined;
      const sourceTimestamp = String(observation["source_timestamp"] ?? "");
      const observedAt = String(observation["observed_at"] ?? "");
      const eligibility = evaluatePolymarketEligibility({
        marketStatus: market["status"] === "active" ? "active" : "suspended",
        acceptingOrders: market["accepting_orders"] === true,
        enableOrderBook: market["enable_order_book"] === true,
        sourceTimestamp,
        observedAt,
        bestBidPrice: number(observation["best_bid_price"]),
        bestBidSize: number(observation["best_bid_size"]),
        bestAskPrice: number(observation["best_ask_price"]),
        bestAskSize: number(observation["best_ask_size"]),
        midpointPrice: number(observation["midpoint_price"]),
        spread: number(observation["spread"]),
        volume24h: number(observation["volume_24h"]),
        liquidity: number(observation["liquidity"]),
      });
      const probability = eligibility.selectedPrice;
      const decimalEquivalent = probability ? probabilityToDecimalEquivalent(probability) : null;
      if (
        !fixtureId ||
        !fixture ||
        observation["is_eligible"] !== true ||
        !eligibility.isEligible ||
        probability === null ||
        decimalEquivalent === null ||
        !fresh(sourceTimestamp, observedAt)
      )
        continue;

      quotes.push({
        providerKey: this.key,
        providerName: this.displayName,
        sourceKind: this.sourceKind,
        fixtureId,
        marketType: String(market["market_type"]) as PolymarketMarketType,
        selectionKey: String(market["selection_key"]),
        sourcePrice: probability,
        priceFormat: "probability",
        impliedProbability: probability,
        decimalEquivalent,
        priceBasis: "midpoint",
        sourceTimestamp,
        observedAt,
        volume24h: number(observation["volume_24h"]),
        liquidity: number(observation["liquidity"]),
        spread: number(observation["spread"]),
      });
    }

    // If duplicate active markets exist for one selection, prefer the deepest liquid market.
    const chosen = new Map<string, OddsProviderQuote>();
    for (const quote of quotes) {
      const key = [quote.fixtureId, quote.marketType, quote.selectionKey].join(":");
      const previous = chosen.get(key);
      const score = (quote.liquidity ?? 0) * 1_000_000 + (quote.volume24h ?? 0);
      const previousScore = previous
        ? (previous.liquidity ?? 0) * 1_000_000 + (previous.volume24h ?? 0)
        : -1;
      if (!previous || score > previousScore) chosen.set(key, quote);
    }
    return [...chosen.values()];
  }
}

export const polymarketOddsProvider = new PolymarketOddsProvider();
export const oddsProviderRegistry = new OddsProviderRegistry();
oddsProviderRegistry.register(polymarketOddsProvider);

export async function getOddsQuotesForFixtures(
  fixtures: readonly OddsFixtureRef[],
): Promise<OddsProviderQuote[]> {
  return oddsProviderRegistry.quotesForFixtures(fixtures);
}

export async function getPolymarketComparisonForFixture(fixtureId: string): Promise<{
  status: "available" | "indicative" | "stale" | "illiquid" | "unavailable";
  outcomes: {
    home: {
      decimalEquivalent: number;
      impliedProbability: number;
      bidAskRange: { bid: number; ask: number };
    } | null;
    draw: {
      decimalEquivalent: number;
      impliedProbability: number;
      bidAskRange: { bid: number; ask: number };
    } | null;
    away: {
      decimalEquivalent: number;
      impliedProbability: number;
      bidAskRange: { bid: number; ask: number };
    } | null;
  };
  updatedAt?: string | null;
}> {
  const empty = {
    status: "unavailable" as const,
    outcomes: { home: null, draw: null, away: null },
  };
  if (!/^[0-9a-f-]{36}$/i.test(fixtureId)) return empty;

  const { data: fixtureData, error: fixtureError } = await db
    .from("fixtures")
    .select("id,sport,competition,home,away,kickoff_at,status")
    .eq("id", fixtureId)
    .maybeSingle();
  if (fixtureError || !fixtureData) return empty;
  const fixture = fixtureData as unknown as Row;
  if (
    fixture["sport"] !== "soccer" ||
    fixture["status"] !== "scheduled" ||
    !isPolymarketCompetitionEligible(String(fixture["competition"] ?? ""))
  )
    return empty;
  if (!(await polymarketDisplayEnabled())) return empty;

  const { data: eventData, error: eventError } = await db
    .from("pfie_market_events")
    .select("id")
    .eq("provider_key", "polymarket")
    .eq("fixture_id", fixtureId)
    .eq("is_active", true)
    .eq("is_closed", false)
    .eq("is_archived", false)
    .limit(1);
  if (eventError) throw new Error("Unable to load Polymarket event: " + eventError.message);
  const eventId = rows(eventData)[0]?.["id"];
  if (!eventId) return empty;

  const { data: marketData, error: marketError } = await db
    .from("pfie_markets")
    .select("id,selection_key,status,accepting_orders,enable_order_book")
    .eq("event_id", String(eventId))
    .eq("market_type", "match_result")
    .in("selection_key", ["home", "draw", "away"]);
  if (marketError) throw new Error("Unable to load Polymarket 1X2 markets: " + marketError.message);
  const markets = rows(marketData);
  if (markets.length !== 3) return empty;

  const { data: outcomeData, error: outcomeError } = await db
    .from("pfie_market_outcomes")
    .select("id,market_id")
    .in(
      "market_id",
      markets.map((market) => String(market["id"])),
    )
    .eq("outcome_key", "yes");
  if (outcomeError) throw new Error("Unable to load Polymarket outcomes: " + outcomeError.message);
  const outcomes = rows(outcomeData);
  if (outcomes.length !== 3) return empty;

  const { data: observationData, error: observationError } = await db
    .from("pfie_latest_market_observations")
    .select(
      "market_outcome_id,source_timestamp,observed_at,best_bid_price,best_bid_size,best_ask_price,best_ask_size,midpoint_price",
    )
    .in(
      "market_outcome_id",
      outcomes.map((outcome) => String(outcome["id"])),
    );
  if (observationError)
    throw new Error("Unable to load Polymarket observations: " + observationError.message);

  const marketById = new Map(markets.map((market) => [String(market["id"]), market]));
  const observationByOutcome = new Map(
    rows(observationData).map((observation) => [
      String(observation["market_outcome_id"]),
      observation,
    ]),
  );
  type Outcome = {
    decimalEquivalent: number;
    impliedProbability: number;
    bidAskRange: { bid: number; ask: number };
  } | null;
  const result: { home: Outcome; draw: Outcome; away: Outcome } = {
    home: null,
    draw: null,
    away: null,
  };
  const sourceTimestamps: string[] = [];
  let hasStaleData = false;

  for (const outcome of outcomes) {
    const market = marketById.get(String(outcome["market_id"]));
    const observation = observationByOutcome.get(String(outcome["id"]));
    if (!market || !observation) return empty;

    const sourceTimestamp = String(observation["source_timestamp"] ?? "");
    const observedAt = String(observation["observed_at"] ?? "");
    const eligibility = evaluateIndicativePolymarketEligibility({
      marketStatus: market["status"] === "active" ? "active" : "suspended",
      acceptingOrders: market["accepting_orders"] === true,
      enableOrderBook: market["enable_order_book"] === true,
      sourceTimestamp,
      observedAt,
      bestBidPrice: number(observation["best_bid_price"]),
      bestBidSize: number(observation["best_bid_size"]),
      bestAskPrice: number(observation["best_ask_price"]),
      bestAskSize: number(observation["best_ask_size"]),
      midpointPrice: number(observation["midpoint_price"]),
      spread: null,
      volume24h: null,
      liquidity: null,
    });
    if (!eligibility.isEligible || eligibility.selectedPrice === null) {
      if (
        eligibility.ineligibleReason === "stale_source_timestamp" ||
        eligibility.ineligibleReason === "stale_observation"
      ) {
        hasStaleData = true;
        continue;
      }
      return empty;
    }
    const selection = String(market["selection_key"]);
    const bid = number(observation["best_bid_price"]);
    const ask = number(observation["best_ask_price"]);
    if (
      (selection !== "home" && selection !== "draw" && selection !== "away") ||
      bid === null ||
      ask === null
    )
      return empty;
    const decimalEquivalent = probabilityToDecimalEquivalent(eligibility.selectedPrice);
    if (decimalEquivalent === null) return empty;
    result[selection] = {
      decimalEquivalent,
      impliedProbability: eligibility.selectedPrice,
      bidAskRange: { bid, ask },
    };
    sourceTimestamps.push(sourceTimestamp);
  }

  if (hasStaleData || Object.values(result).some((value) => value === null)) {
    return { ...empty, status: "stale" };
  }
  return {
    status: "indicative",
    outcomes: result,
    updatedAt: sourceTimestamps.sort().at(-1) ?? null,
  };
}

export type FixturePrice = { odds: number; updatedAt: string };
export type FixturePrices = Partial<Record<"home" | "draw" | "away", FixturePrice>>;

/**
 * Match-result prices for a short list of fixtures in one pass (quick picks and the homepage hero). Same rights gate
 * and indicative rules as getPolymarketComparisonForFixture, but each result stands on its own: one stale price does
 * not hide the other two. Fixtures without a usable price are left out.
 */
export async function getMatchResultPrices(
  fixtureIds: readonly string[],
): Promise<Record<string, FixturePrices>> {
  const ids = [...new Set(fixtureIds)].filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 20);
  if (!ids.length || !(await polymarketDisplayEnabled())) return {};
  const { data: fixtureData, error: fixtureError } = await db
    .from("fixtures")
    .select("id,competition")
    .in("id", ids)
    .eq("sport", "soccer")
    .eq("status", "scheduled")
    .gt("kickoff_at", new Date().toISOString());
  if (fixtureError) throw new Error("Unable to load fixtures: " + fixtureError.message);
  const eligible = rows(fixtureData)
    .filter((f) => isPolymarketCompetitionEligible(String(f["competition"] ?? "")))
    .map((f) => String(f["id"]));
  if (!eligible.length) return {};

  const { data: eventData, error: eventError } = await db
    .from("pfie_market_events")
    .select("id,fixture_id")
    .eq("provider_key", "polymarket")
    .in("fixture_id", eligible)
    .eq("is_active", true)
    .eq("is_closed", false)
    .eq("is_archived", false);
  if (eventError) throw new Error("Unable to load price events: " + eventError.message);
  const fixtureOf = new Map(rows(eventData).map((e) => [String(e["id"]), String(e["fixture_id"])]));
  if (!fixtureOf.size) return {};

  const { data: marketData, error: marketError } = await db
    .from("pfie_markets")
    .select("id,event_id,selection_key,status,accepting_orders,enable_order_book")
    .in("event_id", [...fixtureOf.keys()])
    .eq("market_type", "match_result")
    .in("selection_key", ["home", "draw", "away"]);
  if (marketError) throw new Error("Unable to load price markets: " + marketError.message);
  const marketById = new Map(rows(marketData).map((m) => [String(m["id"]), m]));
  if (!marketById.size) return {};

  const { data: outcomeData, error: outcomeError } = await db
    .from("pfie_market_outcomes")
    .select("id,market_id")
    .in("market_id", [...marketById.keys()])
    .eq("outcome_key", "yes");
  if (outcomeError) throw new Error("Unable to load price outcomes: " + outcomeError.message);
  const marketOf = new Map(rows(outcomeData).map((o) => [String(o["id"]), String(o["market_id"])]));
  if (!marketOf.size) return {};

  const { data: observationData, error: observationError } = await db
    .from("pfie_latest_market_observations")
    .select(
      "market_outcome_id,source_timestamp,observed_at,best_bid_price,best_bid_size,best_ask_price,best_ask_size,midpoint_price",
    )
    .in("market_outcome_id", [...marketOf.keys()]);
  if (observationError) throw new Error("Unable to load prices: " + observationError.message);

  const out: Record<string, FixturePrices> = {};
  for (const o of rows(observationData)) {
    const market = marketById.get(marketOf.get(String(o["market_outcome_id"])) ?? "");
    const fixtureId = market ? fixtureOf.get(String(market["event_id"])) : undefined;
    const selection = String(market?.["selection_key"] ?? "");
    if (
      !market ||
      !fixtureId ||
      (selection !== "home" && selection !== "draw" && selection !== "away")
    )
      continue;
    const check = evaluateIndicativePolymarketEligibility({
      marketStatus: market["status"] === "active" ? "active" : "suspended",
      acceptingOrders: market["accepting_orders"] === true,
      enableOrderBook: market["enable_order_book"] === true,
      sourceTimestamp: String(o["source_timestamp"] ?? ""),
      observedAt: String(o["observed_at"] ?? ""),
      bestBidPrice: number(o["best_bid_price"]),
      bestBidSize: number(o["best_bid_size"]),
      bestAskPrice: number(o["best_ask_price"]),
      bestAskSize: number(o["best_ask_size"]),
      midpointPrice: number(o["midpoint_price"]),
      spread: null,
      volume24h: null,
      liquidity: null,
    });
    const decimal =
      check.isEligible && check.selectedPrice !== null
        ? probabilityToDecimalEquivalent(check.selectedPrice)
        : null;
    // Picks accept 1.01 to 50 with two decimals.
    if (decimal === null || decimal < 1.01 || decimal > 50) continue;
    (out[fixtureId] ??= {})[selection] = {
      odds: Math.round(decimal * 100) / 100,
      updatedAt: String(o["source_timestamp"]),
    };
  }
  return out;
}
