import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  discoverGammaEvents,
  fetchClobOrderBooks,
  matchGammaEventToFixture,
  normaliseOrderBook,
  parseGammaMarkets,
  type PolymarketFixtureCandidate,
} from "./polymarket";
import { evaluatePolymarketEligibility } from "./eligibility";

const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
type Row = Record<string, unknown>;
const SERIES_IDS: Record<string, string> = {
  "Premier League": "10188",
  "La Liga": "10193",
  "Saudi Pro League": "10361",
};
const COMPETITIONS: Record<string, string[]> = {
  "Premier League": ["epl", "premier league", "english premier league"],
  Bundesliga: ["bundesliga"],
  "UEFA Champions League": ["ucl", "uefa champions league"],
  "Saudi Pro League": ["saudi-pro", "saudi pro league", "saudi pro"],
  "La Liga": ["laliga", "la liga"],
};
const rows = (v: unknown): Row[] =>
  Array.isArray(v) ? v.filter((x): x is Row => !!x && typeof x === "object") : [];
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

async function providerReady() {
  const { data, error } = await db
    .from("pfie_market_providers")
    .select(
      "enabled,data_rights_status,collection_approved,storage_approved,display_approved,attribution_approved,retention_approved,redistribution_approved,rights_evidence_url,rights_reviewed_at,rights_reviewed_by",
    )
    .eq("provider_key", "polymarket")
    .maybeSingle();
  if (error || !data) throw new Error("Polymarket provider registry is unavailable.");
  const p = data as Row;
  if (
    p.enabled !== true ||
    p.data_rights_status !== "approved" ||
    !p.rights_evidence_url ||
    !p.rights_reviewed_at ||
    !p.rights_reviewed_by ||
    [
      "collection_approved",
      "storage_approved",
      "display_approved",
      "attribution_approved",
      "retention_approved",
      "redistribution_approved",
    ].some((k) => p[k] !== true)
  ) {
    throw new Error(
      "Polymarket collection is disabled until all data-rights approvals are recorded.",
    );
  }
}
function competitionAllowed(value: string, selected: string[]) {
  const key = value.trim().toLowerCase().replace(/[_]/g, " ").replace(/\s+/g, " ");
  return selected.some((name) => (COMPETITIONS[name] ?? []).includes(key));
}
async function fixturesFor(selected: string[]) {
  const from = new Date();
  const to = new Date(from.getTime() + 14 * 86400000);
  const { data, error } = await db
    .from("fixtures")
    .select("id,sport,competition,home,away,kickoff_at,status")
    .eq("provider", "pfie")
    .eq("sport", "soccer")
    .eq("status", "scheduled")
    .gte("kickoff_at", from.toISOString())
    .lte("kickoff_at", to.toISOString())
    .order("kickoff_at", { ascending: true })
    .limit(1000);
  if (error) throw new Error("Could not load PFIE fixtures: " + error.message);
  return rows(data)
    .filter((r) => competitionAllowed(String(r.competition ?? ""), selected))
    .map((r) => ({
      id: String(r.id),
      sport: String(r.sport),
      competition: String(r.competition),
      home: String(r.home),
      away: String(r.away),
      kickoffAt: String(r.kickoff_at),
    })) as PolymarketFixtureCandidate[];
}
async function candidateSet(selected: string[]) {
  if (!selected.length || selected.some((x) => !Object.hasOwn(COMPETITIONS, x)))
    throw new Error("Select one or more supported competitions.");
  await providerReady();
  const fixtures = await fixturesFor(selected);
  const from = new Date();
  const to = new Date(from.getTime() + 14 * 86400000);
  const selectedSeries = selected
    .map((name) => SERIES_IDS[name])
    .filter((id): id is string => Boolean(id));
  // Keep the soccer-tag fallback for competitions without a confirmed series mapping.
  if (selected.some((name) => !SERIES_IDS[name])) selectedSeries.push("__soccer_fallback__");
  const seriesIds = selectedSeries.map((id) => (id === "__soccer_fallback__" ? null : id));
  const events = await discoverGammaEvents({ from, to, maxPages: 25, seriesIds });
  const matched = new Map<
    string,
    {
      fixture: PolymarketFixtureCandidate;
      event: (typeof events)[number];
      competitionKey: string;
      markets: ReturnType<typeof parseGammaMarkets>;
    }
  >();
  for (const event of events) {
    const match = matchGammaEventToFixture(event, fixtures);
    if (!match || !competitionAllowed(match.fixture.competition, selected)) continue;
    const markets = parseGammaMarkets(event, match.fixture).filter(
      (m) => m.marketType === "match_result",
    );
    // Retain event-only matches so the audit distinguishes missing 1X2 data from
    // fixtures for which no matching active Gamma event was found.
    const prior = matched.get(match.fixture.id);
    if (!prior || markets.length > prior.markets.length)
      matched.set(match.fixture.id, {
        fixture: match.fixture,
        event,
        competitionKey: match.competitionKey,
        markets,
      });
  }
  return {
    fixtures,
    matched,
    eventsScanned: events.length,
    from: from.toISOString(),
    to: to.toISOString(),
  };
}
export async function previewManualPolymarketDiscovery(selected: string[]) {
  const { fixtures, matched, eventsScanned, from, to } = await candidateSet(selected);
  return {
    windowDays: 14,
    from,
    to,
    selected,
    eventsScanned,
    fixtures: fixtures.map((f) => {
      const entry = matched.get(f.id);
      const markets = entry?.markets.length ?? 0;
      return {
        id: f.id,
        competition: f.competition,
        home: f.home,
        away: f.away,
        kickoffAt: f.kickoffAt,
        eventFound: Boolean(entry),
        marketFound: markets > 0,
        coverageStatus: !entry
          ? "no_gamma_event"
          : markets
            ? "matched"
            : "event_without_supported_1x2",
        markets,
      };
    }),
    totals: {
      fixtures: fixtures.length,
      events: matched.size,
      markets: [...matched.values()].reduce((n, x) => n + x.markets.length, 0),
      eventsWithoutMarkets: [...matched.values()].filter((x) => !x.markets.length).length,
      withoutMarkets: fixtures.filter((f) => !matched.get(f.id)?.markets.length).length,
    },
  };
}
export async function runManualPolymarketDiscovery(selected: string[], adminId: string) {
  const { fixtures, matched, eventsScanned, from, to } = await candidateSet(selected);
  let eventsWritten = 0,
    marketsWritten = 0,
    outcomesWritten = 0,
    observationsWritten = 0,
    rejected = 0,
    requests = 0;
  const errors: string[] = [];
  const fixtureIds: string[] = [];
  for (const { fixture, event, competitionKey, markets } of matched.values()) {
    const { data, error } = await db
      .from("pfie_market_events")
      .upsert(
        {
          provider_key: "polymarket",
          provider_event_id: event.id,
          slug: event.slug,
          event_name: event.title.slice(0, 500),
          competition_key: competitionKey,
          fixture_id: fixture.id,
          starts_at: event.startsAt ?? fixture.kickoffAt,
          is_active: event.active,
          is_closed: event.closed,
          is_archived: event.archived,
          source_updated_at: event.updatedAt,
          last_seen_at: new Date().toISOString(),
          metadata: {
            title: event.title,
            starts_at: event.startsAt,
            slug: event.slug,
            manual_discovery: true,
          },
        },
        { onConflict: "provider_key,provider_event_id" },
      )
      .select("id")
      .single();
    if (error || !data) {
      errors.push("Event " + event.id + ": " + (error?.message ?? "write failed"));
      continue;
    }
    eventsWritten++;
    fixtureIds.push(fixture.id);
    const eventId = String((data as Row).id);
    for (const market of markets) {
      const up = await db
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
      if (up.error || !up.data) {
        errors.push(
          "Market " + market.providerMarketId + ": " + (up.error?.message ?? "write failed"),
        );
        continue;
      }
      marketsWritten++;
      const marketId = String((up.data as Row).id);
      const outs = await db.from("pfie_market_outcomes").upsert(
        market.outcomes.map((o) => ({
          market_id: marketId,
          outcome_key: o.outcomeKey,
          outcome_label: o.label,
          asset_id: o.assetId,
          asset_id_kind: o.assetIdKind,
          provider_index: o.providerIndex,
        })),
        { onConflict: "market_id,outcome_key" },
      );
      if (outs.error) errors.push("Outcome write: " + outs.error.message);
      else outcomesWritten += market.outcomes.length;
    }
  }
  if (fixtureIds.length) {
    const { data: ev, error: evErr } = await db
      .from("pfie_market_events")
      .select("id")
      .eq("provider_key", "polymarket")
      .in("fixture_id", fixtureIds);
    if (evErr) errors.push(evErr.message);
    const eventIds = rows(ev).map((x) => String(x.id));
    if (eventIds.length) {
      const { data: mk, error: mkErr } = await db
        .from("pfie_markets")
        .select("id,condition_id,status,accepting_orders,enable_order_book,volume_24h,liquidity")
        .in("event_id", eventIds)
        .eq("status", "active")
        .eq("enable_order_book", true);
      if (mkErr) errors.push(mkErr.message);
      const markets = rows(mk),
        marketById = new Map(markets.map((m) => [String(m.id), m]));
      const { data: od, error: odErr } = await db
        .from("pfie_market_outcomes")
        .select("id,market_id,asset_id")
        .in(
          "market_id",
          markets.map((m) => String(m.id)),
        );
      if (odErr) errors.push(odErr.message);
      const outcomes = rows(od);
      for (let offset = 0; offset < outcomes.length; offset += 20) {
        const batch = outcomes.slice(offset, offset + 20);
        try {
          const books = await fetchClobOrderBooks(batch.map((o) => String(o.asset_id)));
          requests++;
          const byAsset = new Map(books.map((b) => [b.assetId, b]));
          const observations: Row[] = [];
          for (const o of batch) {
            const book = byAsset.get(String(o.asset_id));
            if (!book) {
              rejected++;
              continue;
            }
            const b = normaliseOrderBook(book),
              m = marketById.get(String(o.market_id));
            const observedAt = new Date().toISOString();
            const crossed =
              b.bestBidPrice !== null && b.bestAskPrice !== null && b.bestBidPrice > b.bestAskPrice;
            const eligible = evaluatePolymarketEligibility({
              marketStatus: m?.status === "active" ? "active" : "suspended",
              acceptingOrders: m?.accepting_orders === true,
              enableOrderBook: m?.enable_order_book === true,
              sourceTimestamp: b.sourceTimestamp,
              observedAt,
              bestBidPrice: crossed ? null : b.bestBidPrice,
              bestBidSize: crossed ? null : b.bestBidSize,
              bestAskPrice: crossed ? null : b.bestAskPrice,
              bestAskSize: crossed ? null : b.bestAskSize,
              midpointPrice: b.midpointPrice,
              spread: b.spread,
              volume24h: num(m?.volume_24h),
              liquidity: num(m?.liquidity),
            });
            observations.push({
              market_outcome_id: String(o.id),
              source_timestamp: b.sourceTimestamp,
              observed_at: observedAt,
              book_hash: b.bookHash,
              best_bid_price: crossed ? null : b.bestBidPrice,
              best_bid_size: crossed ? null : b.bestBidSize,
              best_ask_price: crossed ? null : b.bestAskPrice,
              best_ask_size: crossed ? null : b.bestAskSize,
              midpoint_price: b.midpointPrice,
              spread: b.spread,
              last_trade_price: b.lastTradePrice,
              volume_24h: m?.volume_24h ?? null,
              liquidity: m?.liquidity ?? null,
              selected_price: eligible.selectedPrice,
              selected_price_basis: "midpoint",
              is_eligible: eligible.isEligible,
              ineligible_reason: eligible.ineligibleReason,
            });
          }
          if (observations.length) {
            const wr = await db
              .from("pfie_market_observations")
              .upsert(observations, { onConflict: "market_outcome_id,source_timestamp,book_hash" });
            if (wr.error) errors.push("Orderbook observations: " + wr.error.message);
            else observationsWritten += observations.length;
          }
        } catch (e) {
          requests++;
          rejected += batch.length;
          errors.push(e instanceof Error ? e.message : "CLOB batch failed");
        }
      }
    }
  }
  const status = errors.length ? "partial" : "succeeded";
  const { error: auditError } = await db.from("admin_actions").insert({
    admin_id: adminId,
    action: "pfie_manual_polymarket_discovery",
    target: selected.join(","),
    detail: {
      selected,
      window_days: 14,
      from,
      to,
      fixtures: fixtures.length,
      matched_events: eventsWritten,
      markets: marketsWritten,
      outcomes: outcomesWritten,
      observations: observationsWritten,
      rejected,
      requests,
      errors: errors.slice(0, 30),
      status,
    },
  });
  if (auditError) errors.push("Audit log write failed: " + auditError.message);
  return {
    ok: errors.length === 0,
    status,
    windowDays: 14,
    from,
    to,
    selected,
    eventsScanned,
    fixtures: fixtures.length,
    events: eventsWritten,
    markets: marketsWritten,
    outcomes: outcomesWritten,
    observations: observationsWritten,
    rejected,
    requests,
    eventsWithoutMarkets: [...matched.values()].filter((x) => !x.markets.length).length,
    withoutMarkets: fixtures.filter((f) => !matched.get(f.id)?.markets.length).length,
    errors: errors.slice(0, 30),
  };
}
