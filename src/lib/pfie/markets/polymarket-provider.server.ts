import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isPolymarketCompetitionEligible } from "./competition";
import { POLYMARKET_GUARDRAILS } from "./eligibility";
import type { OddsFixtureRef, OddsProvider, OddsProviderQuote, PolymarketMarketType } from "./types";

type Row = Record<string, unknown>;
const db = supabaseAdmin as unknown as SupabaseClient;

export interface PolymarketComparisonReadModel {
  status: "available" | "stale" | "illiquid" | "unavailable";
  outcomes: {
    home: { decimalEquivalent: number; impliedProbability: number } | null;
    draw: { decimalEquivalent: number; impliedProbability: number } | null;
    away: { decimalEquivalent: number; impliedProbability: number } | null;
  };
  updatedAt: string | null;
}

interface Snapshot {
  fixtureId: string;
  selectionKey: "home" | "draw" | "away";
  marketType: PolymarketMarketType;
  sourceTimestamp: string;
  observedAt: string;
  selectedPrice: number | null;
  decimalEquivalent: number | null;
  isEligible: boolean;
  ineligibleReason: string | null;
  spread: number | null;
  volume24h: number | null;
  liquidity: number | null;
}

function asRows(value: unknown): Row[] {
  return Array.isArray(value)
    ? value.filter((item): item is Row => !!item && typeof item === "object")
    : [];
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function emptyComparison(status: PolymarketComparisonReadModel["status"] = "unavailable"): PolymarketComparisonReadModel {
  return {
    status,
    outcomes: { home: null, draw: null, away: null },
    updatedAt: null,
  };
}

async function providerIsEnabled(): Promise<boolean> {
  if (process.env["PFIE_POLYMARKET_INGESTION_ENABLED"] !== "true") return false;
  const { data, error } = await db
    .from("pfie_market_providers")
    .select("enabled,data_rights_status,rights_evidence_url,rights_reviewed_at,rights_reviewed_by,collection_approved,storage_approved,display_approved,attribution_approved,retention_approved,redistribution_approved")
    .eq("provider_key", "polymarket")
    .maybeSingle();
  if (error || !data) return false;
  const row = data as unknown as Row;
  return row["enabled"] === true &&
    row["data_rights_status"] === "approved" &&
    Boolean(row["rights_evidence_url"]) &&
    Boolean(row["rights_reviewed_at"]) &&
    Boolean(row["rights_reviewed_by"]) &&
    row["collection_approved"] === true &&
    row["storage_approved"] === true &&
    row["display_approved"] === true &&
    row["attribution_approved"] === true &&
    row["retention_approved"] === true &&
    row["redistribution_approved"] === true;
}

async function loadLatestSnapshots(fixtures: readonly OddsFixtureRef[]): Promise<Snapshot[]> {
  const eligibleFixtures = fixtures.filter(
    (fixture) => fixture.sport === "soccer" && isPolymarketCompetitionEligible(fixture.competition),
  );
  if (!eligibleFixtures.length || !(await providerIsEnabled())) return [];

  const fixtureIds = eligibleFixtures.map((fixture) => fixture.fixtureId);
  const { data: eventData, error: eventError } = await db
    .from("pfie_market_events")
    .select("id,fixture_id")
    .eq("provider_key", "polymarket")
    .eq("is_active", true)
    .eq("is_closed", false)
    .eq("is_archived", false)
    .in("fixture_id", fixtureIds);
  if (eventError) throw new Error(`Unable to load Polymarket fixture events: ${eventError.message}`);
  const events = asRows(eventData);
  if (!events.length) return [];
  const fixtureByEventId = new Map(
    events.map((event) => [String(event["id"]), String(event["fixture_id"])]),
  );

  const { data: marketData, error: marketError } = await db
    .from("pfie_markets")
    .select("id,event_id,market_type,selection_key,status")
    .in("event_id", [...fixtureByEventId.keys()])
    .eq("market_type", "match_result")
    .eq("status", "active");
  if (marketError) throw new Error(`Unable to load Polymarket match-result markets: ${marketError.message}`);
  const markets = asRows(marketData);
  if (!markets.length) return [];
  const marketById = new Map(markets.map((market) => [String(market["id"]), market]));

  const { data: outcomeData, error: outcomeError } = await db
    .from("pfie_market_outcomes")
    .select("id,market_id,outcome_key")
    .in("market_id", [...marketById.keys()])
    .eq("outcome_key", "yes");
  if (outcomeError) throw new Error(`Unable to load Polymarket YES outcomes: ${outcomeError.message}`);
  const outcomes = asRows(outcomeData);
  if (!outcomes.length) return [];
  const outcomeById = new Map(outcomes.map((outcome) => [String(outcome["id"]), outcome]));

  const { data: observationData, error: observationError } = await db
    .from("pfie_market_observations")
    .select("market_outcome_id,source_timestamp,observed_at,selected_price,decimal_equivalent,is_eligible,ineligible_reason,spread,volume_24h,liquidity")
    .in("market_outcome_id", [...outcomeById.keys()])
    .order("source_timestamp", { ascending: false })
    .order("observed_at", { ascending: false })
    .limit(2_000);
  if (observationError) throw new Error(`Unable to load Polymarket observations: ${observationError.message}`);

  const latestByOutcome = new Map<string, Row>();
  for (const observation of asRows(observationData)) {
    const outcomeId = asText(observation["market_outcome_id"]);
    if (outcomeId && !latestByOutcome.has(outcomeId)) latestByOutcome.set(outcomeId, observation);
  }

  const latestBySelection = new Map<string, Snapshot>();
  for (const outcome of outcomes) {
    const outcomeId = String(outcome["id"]);
    const observation = latestByOutcome.get(outcomeId);
    if (!observation) continue;
    const market = marketById.get(String(outcome["market_id"]));
    if (!market) continue;
    const eventId = String(market["event_id"]);
    const fixtureId = fixtureByEventId.get(eventId);
    const selectionKey = asText(market["selection_key"]);
    if (!fixtureId || !selectionKey || !["home", "draw", "away"].includes(selectionKey)) continue;
    const sourceTimestamp = asText(observation["source_timestamp"]);
    const observedAt = asText(observation["observed_at"]);
    if (!sourceTimestamp || !observedAt) continue;
    const snapshot: Snapshot = {
      fixtureId,
      selectionKey: selectionKey as Snapshot["selectionKey"],
      marketType: "match_result",
      sourceTimestamp,
      observedAt,
      selectedPrice: asNumber(observation["selected_price"]),
      decimalEquivalent: asNumber(observation["decimal_equivalent"]),
      isEligible: observation["is_eligible"] === true,
      ineligibleReason: asText(observation["ineligible_reason"]),
      spread: asNumber(observation["spread"]),
      volume24h: asNumber(observation["volume_24h"]),
      liquidity: asNumber(observation["liquidity"]),
    };
    const key = `${fixtureId}:${selectionKey}`;
    const existing = latestBySelection.get(key);
    if (!existing || Date.parse(snapshot.sourceTimestamp) > Date.parse(existing.sourceTimestamp)) {
      latestBySelection.set(key, snapshot);
    }
  }

  return [...latestBySelection.values()];
}

function toQuote(snapshot: Snapshot): OddsProviderQuote | null {
  const ageMs = Date.now() - Date.parse(snapshot.sourceTimestamp);
  if (
    !snapshot.isEligible ||
    !Number.isFinite(ageMs) ||
    ageMs < -POLYMARKET_GUARDRAILS.maxFutureClockSkewMs ||
    ageMs > POLYMARKET_GUARDRAILS.maxQuoteAgeMs ||
    snapshot.selectedPrice === null ||
    snapshot.decimalEquivalent === null
  ) return null;
  return {
    providerKey: "polymarket",
    providerName: "Polymarket",
    sourceKind: "prediction_market",
    fixtureId: snapshot.fixtureId,
    marketType: snapshot.marketType,
    selectionKey: snapshot.selectionKey,
    sourcePrice: snapshot.selectedPrice,
    priceFormat: "probability",
    impliedProbability: snapshot.selectedPrice,
    decimalEquivalent: snapshot.decimalEquivalent,
    priceBasis: "midpoint",
    sourceTimestamp: snapshot.sourceTimestamp,
    observedAt: snapshot.observedAt,
    volume24h: snapshot.volume24h,
    liquidity: snapshot.liquidity,
    spread: snapshot.spread,
  };
}

export class PolymarketOddsProvider implements OddsProvider {
  readonly key = "polymarket";
  readonly displayName = "Polymarket";
  readonly sourceKind = "prediction_market" as const;

  supportsCompetition(competition: string): boolean {
    return isPolymarketCompetitionEligible(competition);
  }

  async getQuotes(fixtures: readonly OddsFixtureRef[]): Promise<OddsProviderQuote[]> {
    const snapshots = await loadLatestSnapshots(fixtures);
    const byFixture = new Map<string, Map<string, OddsProviderQuote>>();
    for (const snapshot of snapshots) {
      const quote = toQuote(snapshot);
      if (!quote) continue;
      const selections = byFixture.get(quote.fixtureId) ?? new Map<string, OddsProviderQuote>();
      selections.set(quote.selectionKey, quote);
      byFixture.set(quote.fixtureId, selections);
    }
    const complete: OddsProviderQuote[] = [];
    for (const selections of byFixture.values()) {
      const home = selections.get("home");
      const draw = selections.get("draw");
      const away = selections.get("away");
      if (home && draw && away) complete.push(home, draw, away);
    }
    return complete;
  }

  async getComparison(fixture: OddsFixtureRef): Promise<PolymarketComparisonReadModel> {
    const snapshots = await loadLatestSnapshots([fixture]);
    const bySelection = new Map(snapshots.map((snapshot) => [snapshot.selectionKey, snapshot]));
    const sides = ["home", "draw", "away"] as const;
    const quotes = sides.map((side) => {
      const snapshot = bySelection.get(side);
      return snapshot ? toQuote(snapshot) : null;
    });
    const [homeQuote, drawQuote, awayQuote] = quotes;
    if (homeQuote && drawQuote && awayQuote) {
      const latest = Math.max(
        Date.parse(homeQuote.observedAt),
        Date.parse(drawQuote.observedAt),
        Date.parse(awayQuote.observedAt),
      );
      return {
        status: "available",
        outcomes: {
          home: { decimalEquivalent: homeQuote.decimalEquivalent, impliedProbability: homeQuote.impliedProbability },
          draw: { decimalEquivalent: drawQuote.decimalEquivalent, impliedProbability: drawQuote.impliedProbability },
          away: { decimalEquivalent: awayQuote.decimalEquivalent, impliedProbability: awayQuote.impliedProbability },
        },
        updatedAt: new Date(latest).toISOString(),
      };
    }

    const latestSnapshots = sides.map((side) => bySelection.get(side)).filter((item): item is Snapshot => !!item);
    if (latestSnapshots.some((snapshot) => {
      const ageMs = Date.now() - Date.parse(snapshot.sourceTimestamp);
      return Number.isFinite(ageMs) && ageMs > POLYMARKET_GUARDRAILS.maxQuoteAgeMs;
    })) return emptyComparison("stale");

    const liquidityReasons = new Set([
      "wide_spread",
      "low_liquidity",
      "low_volume_24h",
      "shallow_bid_depth",
      "shallow_ask_depth",
    ]);
    if (latestSnapshots.some((snapshot) => snapshot.ineligibleReason && liquidityReasons.has(snapshot.ineligibleReason))) {
      return emptyComparison("illiquid");
    }
    return emptyComparison("unavailable");
  }
}

export const polymarketOddsProvider = new PolymarketOddsProvider();
