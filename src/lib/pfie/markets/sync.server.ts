import { supabaseAdmin } from "@/integrations/supabase/client.server";

import {
  discoverGammaEvents,
  fetchMoreMarkets,
  fetchClobOrderBooks,
  matchGammaEventToFixture,
  normaliseOrderBook,
  parseGammaMarkets,
  type PolymarketFixtureCandidate,
} from "./polymarket";
import type { PolymarketMarketRecord } from "./types";
import { evaluatePolymarketEligibility } from "./eligibility";

type SyncKind = "discovery" | "orderbook";
type LooseRow = Record<string, unknown>;
const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;

/** Five markets a match (three results, over 2.5, both teams to score). */
const MAX_EVENTS_PER_RUN = 100;

const TARGETED_SERIES_IDS: Record<string, string> = {
  "Premier League": "10188",
  "La Liga": "10193",
  "Saudi Pro League": "10361",
};
const TARGETED_COMPETITIONS: Record<string, string[]> = {
  "Premier League": ["premier league", "english premier league", "epl"],
  "La Liga": ["la liga", "laliga"],
  "Saudi Pro League": ["saudi pro league", "saudi-pro", "saudi pro"],
};
function normaliseCompetition(value: string): string {
  return value.trim().toLocaleLowerCase("en-ZA").replace(/[_]+/g, " ").replace(/\s+/g, " ");
}
function selectedCompetition(value: string, selected: readonly string[]): boolean {
  const key = normaliseCompetition(value);
  return selected.some((name) => (TARGETED_COMPETITIONS[name] ?? []).includes(key));
}

function asRows(value: unknown): LooseRow[] {
  return Array.isArray(value)
    ? value.filter((item): item is LooseRow => !!item && typeof item === "object")
    : [];
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function providerGate(): Promise<{ enabled: boolean; reason?: string }> {
  const { data, error } = await db
    .from("pfie_market_providers")
    .select(
      "enabled,data_rights_status,collection_approved,storage_approved,display_approved,attribution_approved,retention_approved,redistribution_approved,rights_evidence_url,rights_reviewed_at,rights_reviewed_by",
    )
    .eq("provider_key", "polymarket")
    .maybeSingle();
  if (error)
    return { enabled: false, reason: "provider_registry_unavailable_or_migration_not_applied" };
  const row = data as LooseRow | null;
  if (!row) return { enabled: false, reason: "provider_registry_entry_missing" };
  const approved =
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
  if (!approved) return { enabled: false, reason: "documented_data_rights_approval_incomplete" };
  if (row["enabled"] !== true) return { enabled: false, reason: "provider_disabled_in_registry" };
  return { enabled: true };
}

async function startRun(kind: SyncKind): Promise<string> {
  const { data, error } = await db
    .from("pfie_market_sync_runs")
    .insert({ provider_key: "polymarket", run_kind: kind, status: "running" })
    .select("id")
    .single();
  if (error || !data)
    throw new Error(`Unable to create Polymarket sync run: ${error?.message ?? "no row returned"}`);
  return String((data as LooseRow)["id"]);
}

async function finishRun(
  id: string,
  status: "succeeded" | "partial" | "failed",
  counts: {
    events?: number;
    markets?: number;
    outcomes?: number;
    observations?: number;
    rejected?: number;
    requests?: number;
  },
  errors: string[] = [],
): Promise<void> {
  const { error } = await db
    .from("pfie_market_sync_runs")
    .update({
      status,
      finished_at: new Date().toISOString(),
      events_discovered: counts.events ?? 0,
      markets_discovered: counts.markets ?? 0,
      outcomes_observed: counts.outcomes ?? 0,
      observations_written: counts.observations ?? 0,
      observations_rejected: counts.rejected ?? 0,
      request_count: counts.requests ?? 0,
      errors: errors.slice(0, 30).map((item) => item.slice(0, 500)),
    })
    .eq("id", id);
  if (error) throw new Error(`Unable to finish Polymarket sync run: ${error.message}`);
}

async function loadFixtures(selected?: readonly string[]): Promise<PolymarketFixtureCandidate[]> {
  const targeted = Boolean(selected?.length);
  const from = new Date(Date.now() - (targeted ? 0 : 3 * 60 * 60 * 1000)).toISOString();
  const to = new Date(Date.now() + (targeted ? 14 : 21) * 86_400_000).toISOString();
  const { data, error } = await db
    .from("fixtures")
    .select("id,sport,competition,home,away,kickoff_at,status")
    .eq("provider", "pfie")
    .eq("sport", "soccer")
    .in("status", ["scheduled", "live"])
    .gte("kickoff_at", from)
    .lte("kickoff_at", to)
    .order("kickoff_at", { ascending: true })
    .limit(targeted ? 1000 : 500);
  if (error) throw new Error("Unable to load PFIE fixture candidates: " + error.message);
  return asRows(data)
    .map((row) => ({
      id: String(row["id"]),
      sport: String(row["sport"]),
      competition: String(row["competition"]),
      home: String(row["home"]),
      away: String(row["away"]),
      kickoffAt: String(row["kickoff_at"]),
    }))
    .filter((fixture) => !selected?.length || selectedCompetition(fixture.competition, selected));
}

function eventMetadata(event: {
  title: string;
  startsAt: string | null;
  slug: string | null;
}): LooseRow {
  return { title: event.title.slice(0, 500), starts_at: event.startsAt, slug: event.slug };
}

async function persistMarkets(
  eventId: string,
  markets: readonly PolymarketMarketRecord[],
): Promise<number> {
  let outcomeCount = 0;
  for (const market of markets) {
    const { data, error } = await db
      .from("pfie_markets")
      .upsert(
        {
          event_id: eventId,
          provider_market_id: market.providerMarketId,
          condition_id: market.conditionId,
          slug: market.slug,
          question: market.question.slice(0, 1000),
          market_type: market.marketType,
          selection_key: market.selectionKey,
          market_version: market.marketVersion,
          status: market.status,
          accepting_orders: market.acceptingOrders,
          enable_order_book: market.enableOrderBook,
          volume_24h: market.volume24h,
          liquidity: market.liquidity,
          metadata: {},
        },
        { onConflict: "event_id,provider_market_id" },
      )
      .select("id")
      .single();
    if (error || !data)
      throw new Error(`Market upsert failed: ${error?.message ?? market.providerMarketId}`);
    const marketId = String((data as LooseRow)["id"]);
    const outcomes = market.outcomes.map((outcome) => ({
      market_id: marketId,
      outcome_key: outcome.outcomeKey,
      outcome_label: outcome.label,
      asset_id: outcome.assetId,
      asset_id_kind: outcome.assetIdKind,
      provider_index: outcome.providerIndex,
    }));
    const result = await db.from("pfie_market_outcomes").upsert(outcomes, {
      onConflict: "market_id,outcome_key",
    });
    if (result.error) throw new Error(`Outcome upsert failed: ${result.error.message}`);
    outcomeCount += outcomes.length;
  }
  return outcomeCount;
}

async function runDiscovery(selected?: readonly string[]): Promise<{
  fixtures: number;
  fixtureIds: string[];
  events: number;
  markets: number;
  outcomes: number;
  requests: number;
  errors: string[];
}> {
  const targeted = Boolean(selected?.length);
  const fixtures = await loadFixtures(selected);
  const events = await discoverGammaEvents({
    from: new Date(Date.now() - (targeted ? 0 : 3 * 60 * 60 * 1000)),
    to: new Date(Date.now() + (targeted ? 14 : 21) * 86_400_000),
    maxPages: targeted ? 5 : 3,
    seriesIds: selected
      ?.map((name) => TARGETED_SERIES_IDS[name])
      .filter((id): id is string => Boolean(id)),
  });
  let matchedEvents = 0;
  let marketCount = 0;
  let outcomeCount = 0;
  const errors: string[] = [];
  const matched = events.flatMap((event) => {
    const match = matchGammaEventToFixture(event, fixtures);
    return match ? [{ event, match }] : [];
  });
  // Over/under 2.5 and both teams to score. A failure here must not cost the match results.
  const more = await fetchMoreMarkets(
    matched.flatMap(({ event }) => (event.slug ? [event.slug] : [])),
  ).catch((error: unknown) => {
    errors.push("goal markets: " + (error instanceof Error ? error.message : "unavailable"));
    return new Map<string, never>();
  });
  for (const { event, match } of matched) {
    const extra = event.slug ? more.get(event.slug) : undefined;
    const markets = [
      ...parseGammaMarkets(event, match.fixture),
      ...(extra ? parseGammaMarkets(extra, match.fixture) : []),
    ].filter((m) => m.marketType !== "total_goals" || m.selectionKey === "over_2_5");
    if (!markets.length) continue;
    const { data, error } = await db
      .from("pfie_market_events")
      .upsert(
        {
          provider_key: "polymarket",
          provider_event_id: event.id,
          slug: event.slug,
          event_name: event.title.slice(0, 500),
          competition_key: match.competitionKey,
          fixture_id: match.fixture.id,
          starts_at: event.startsAt ?? match.fixture.kickoffAt,
          is_active: event.active,
          is_closed: event.closed,
          is_archived: event.archived,
          source_updated_at: event.updatedAt,
          last_seen_at: new Date().toISOString(),
          metadata: eventMetadata(event),
        },
        { onConflict: "provider_key,provider_event_id" },
      )
      .select("id")
      .single();
    if (error || !data) {
      errors.push(`event ${event.id}: ${error?.message ?? "upsert returned no row"}`);
      continue;
    }
    matchedEvents += 1;
    try {
      outcomeCount += await persistMarkets(String((data as LooseRow)["id"]), markets);
      marketCount += markets.length;
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "market_persist_failed");
    }
  }
  return {
    fixtures: fixtures.length,
    fixtureIds: fixtures.map((fixture) => fixture.id),
    events: matchedEvents,
    markets: marketCount,
    outcomes: outcomeCount,
    requests: Math.max(1, Math.ceil(events.length / 200)),
    errors,
  };
}

async function runOrderbooks(fixtureIds?: readonly string[]): Promise<{
  outcomes: number;
  observations: number;
  requests: number;
  rejected: number;
  errors: string[];
}> {
  let eventIds: string[] | null = null;
  if (fixtureIds) {
    if (!fixtureIds.length)
      return { outcomes: 0, observations: 0, requests: 0, rejected: 0, errors: [] };
    const { data: eventRows, error: eventError } = await db
      .from("pfie_market_events")
      .select("id")
      .eq("provider_key", "polymarket")
      .in("fixture_id", [...fixtureIds]);
    if (eventError)
      throw new Error("Unable to load targeted Polymarket events: " + eventError.message);
    eventIds = asRows(eventRows).map((row) => String(row["id"]));
    if (!eventIds.length)
      return { outcomes: 0, observations: 0, requests: 0, rejected: 0, errors: [] };
  }
  if (!eventIds) {
    // Matches that have not kicked off, soonest first: started ones used to take up places in the list.
    const { data: open, error: openError } = await db
      .from("pfie_market_events")
      .select("id")
      .eq("provider_key", "polymarket")
      .gt("starts_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(MAX_EVENTS_PER_RUN);
    if (openError) throw new Error("Unable to load open Polymarket events: " + openError.message);
    eventIds = asRows(open).map((row) => String(row["id"]));
  }
  const { data: marketData, error: marketError } = await db
    .from("pfie_markets")
    .select(
      "id,condition_id,status,accepting_orders,enable_order_book,volume_24h,liquidity,event_id",
    )
    .eq("status", "active")
    .eq("enable_order_book", true)
    .in("event_id", eventIds)
    .limit(MAX_EVENTS_PER_RUN * 5);
  if (marketError)
    throw new Error(`Unable to load active Polymarket markets: ${marketError.message}`);
  const markets = asRows(marketData);
  if (!markets.length) {
    return {
      outcomes: 0,
      observations: 0,
      requests: 0,
      rejected: 0,
      errors: ["No active Polymarket order-book markets are available after discovery."],
    };
  }
  const marketIds = markets.map((row) => String(row["id"]));
  const { data: outcomeData, error: outcomeError } = await db
    .from("pfie_market_outcomes")
    .select("id,market_id,asset_id,asset_id_kind")
    .in("market_id", marketIds)
    // The other side of a two-way market is one minus this one, so reading it would only double the work.
    .eq("outcome_key", "yes")
    .limit(marketIds.length);
  if (outcomeError) throw new Error(`Unable to load Polymarket outcomes: ${outcomeError.message}`);
  const outcomes = asRows(outcomeData);
  const marketById = new Map(markets.map((row) => [String(row["id"]), row]));
  let written = 0;
  let rejected = 0;
  let requests = 0;
  const errors: string[] = [];
  for (let offset = 0; offset < outcomes.length; offset += 50) {
    const batch = outcomes.slice(offset, offset + 50);
    try {
      const books = await fetchClobOrderBooks(batch.map((outcome) => String(outcome["asset_id"])));
      requests += 1;
      const booksByAsset = new Map(books.map((book) => [book.assetId, book]));
      const rows: LooseRow[] = [];
      for (const outcome of batch) {
        const assetId = String(outcome["asset_id"]);
        const book = booksByAsset.get(assetId);
        if (!book) {
          rejected += 1;
          errors.push("No CLOB book returned for asset " + assetId.slice(0, 24));
          continue;
        }
        const normalised = normaliseOrderBook(book);
        const market = marketById.get(String(outcome["market_id"]));
        const crossedBook =
          normalised.bestBidPrice !== null &&
          normalised.bestAskPrice !== null &&
          normalised.bestBidPrice > normalised.bestAskPrice;
        const observedAt = new Date().toISOString();
        const eligibility = evaluatePolymarketEligibility({
          marketStatus: market?.["status"] === "active" ? "active" : "suspended",
          acceptingOrders: market?.["accepting_orders"] === true,
          enableOrderBook: market?.["enable_order_book"] === true,
          sourceTimestamp: normalised.sourceTimestamp,
          observedAt,
          bestBidPrice: normalised.bestBidPrice,
          bestBidSize: normalised.bestBidSize,
          bestAskPrice: normalised.bestAskPrice,
          bestAskSize: normalised.bestAskSize,
          midpointPrice: normalised.midpointPrice,
          spread: normalised.spread,
          volume24h: nullableNumber(market?.["volume_24h"]),
          liquidity: nullableNumber(market?.["liquidity"]),
        });
        rows.push({
          market_outcome_id: String(outcome["id"]),
          source_timestamp: normalised.sourceTimestamp,
          observed_at: observedAt,
          book_hash: normalised.bookHash,
          best_bid_price: crossedBook ? null : normalised.bestBidPrice,
          best_bid_size: crossedBook ? null : normalised.bestBidSize,
          best_ask_price: crossedBook ? null : normalised.bestAskPrice,
          best_ask_size: crossedBook ? null : normalised.bestAskSize,
          midpoint_price: normalised.midpointPrice,
          spread: normalised.spread,
          last_trade_price: normalised.lastTradePrice,
          volume_24h: market?.["volume_24h"] ?? null,
          liquidity: market?.["liquidity"] ?? null,
          selected_price: eligibility.selectedPrice,
          selected_price_basis: "midpoint",
          is_eligible: eligibility.isEligible,
          ineligible_reason: eligibility.ineligibleReason,
        });
      }
      if (rows.length) {
        const { error } = await db
          .from("pfie_market_observations")
          .upsert(rows, { onConflict: "market_outcome_id,source_timestamp,book_hash" });
        if (error) errors.push("observation write: " + error.message);
        else written += rows.length;
      }
    } catch (error) {
      requests += 1;
      rejected += batch.length;
      errors.push(error instanceof Error ? error.message : "orderbook_batch_fetch_failed");
    }
  }
  return { outcomes: outcomes.length, observations: written, requests, rejected, errors };
}

async function hasActiveOrderBookMarkets(): Promise<boolean> {
  const { data, error } = await db
    .from("pfie_markets")
    .select("id")
    .eq("status", "active")
    .eq("enable_order_book", true)
    .limit(1);
  if (error) throw new Error(`Unable to check active Polymarket markets: ${error.message}`);
  return (data ?? []).length > 0;
}

async function hasRecentDiscoveryRun(): Promise<boolean> {
  const since = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
  const { data, error } = await db
    .from("pfie_market_sync_runs")
    .select("id")
    .eq("provider_key", "polymarket")
    .eq("run_kind", "discovery")
    .in("status", ["succeeded", "partial"])
    .gte("started_at", since)
    .limit(1);
  if (error)
    throw new Error(`Unable to inspect recent Polymarket discovery runs: ${error.message}`);
  return (data ?? []).length > 0;
}

export async function runPolymarketSync(
  kind: SyncKind,
  competitions?: string[],
): Promise<Record<string, unknown>> {
  const selected = competitions?.length ? [...new Set(competitions)] : undefined;
  if (selected?.some((name) => !Object.hasOwn(TARGETED_COMPETITIONS, name)))
    throw new Error("Unsupported targeted Polymarket competition.");
  if (process.env["PFIE_POLYMARKET_INGESTION_ENABLED"] !== "true") {
    return { ok: true, disabled: true, reason: "ingestion_feature_flag_off" };
  }
  const gate = await providerGate();
  if (!gate.enabled) return { ok: true, disabled: true, reason: gate.reason };
  const runId = await startRun(kind);
  try {
    if (kind === "discovery") {
      const result = await runDiscovery(selected);
      await finishRun(
        runId,
        result.errors.length ? "partial" : "succeeded",
        {
          events: result.events,
          markets: result.markets,
          outcomes: result.outcomes,
          requests: result.requests,
        },
        result.errors,
      );
      return {
        ok: result.errors.length === 0,
        runId,
        kind,
        competitions: selected ?? null,
        windowDays: selected ? 14 : 21,
        ...result,
      };
    }
    if (selected) {
      const fixtures = await loadFixtures(selected);
      const result = await runOrderbooks(fixtures.map((fixture) => fixture.id));
      await finishRun(
        runId,
        result.errors.length ? "partial" : "succeeded",
        {
          outcomes: result.outcomes,
          observations: result.observations,
          rejected: result.rejected,
          requests: result.requests,
        },
        result.errors,
      );
      return {
        ok: result.errors.length === 0,
        runId,
        kind,
        competitions: selected,
        windowDays: 14,
        fixtures: fixtures.length,
        ...result,
      };
    }
    let bootstrapDiscovery: {
      runId: string;
      events: number;
      markets: number;
      outcomes: number;
      requests: number;
      errors: string[];
    } | null = null;

    if (!(await hasActiveOrderBookMarkets()) && !(await hasRecentDiscoveryRun())) {
      const discoveryRunId = await startRun("discovery");
      try {
        const discovery = await runDiscovery();
        await finishRun(
          discoveryRunId,
          discovery.errors.length ? "partial" : "succeeded",
          {
            events: discovery.events,
            markets: discovery.markets,
            outcomes: discovery.outcomes,
            requests: discovery.requests,
          },
          discovery.errors,
        );
        bootstrapDiscovery = { runId: discoveryRunId, ...discovery };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "polymarket_discovery_bootstrap_failed";
        await finishRun(discoveryRunId, "failed", {}, [message]).catch(() => undefined);
        throw error;
      }
    }

    const result = await runOrderbooks();
    const errors = [...result.errors, ...(bootstrapDiscovery?.errors ?? [])];
    await finishRun(
      runId,
      errors.length ? "partial" : "succeeded",
      {
        outcomes: result.outcomes,
        observations: result.observations,
        rejected: result.rejected,
        requests: result.requests + (bootstrapDiscovery?.requests ?? 0),
      },
      errors,
    );
    return {
      ok: errors.length === 0,
      runId,
      kind,
      ...result,
      ...(bootstrapDiscovery ? { bootstrapDiscovery } : {}),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "polymarket_sync_failed";
    await finishRun(runId, "failed", {}, [message]).catch(() => undefined);
    throw error;
  }
}
