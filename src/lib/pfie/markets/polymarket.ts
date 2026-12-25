import type {
  PolymarketMarketRecord,
  PolymarketMarketStatus,
  PolymarketMarketType,
  PolymarketMarketVersion,
  PolymarketOrderBookSnapshot,
} from "./types";
import { normaliseTeam as canonicalTeam } from "@/lib/pfie/teams";

import { isPolymarketCompetitionEligible } from "./competition";

export const POLYMARKET_GAMMA_URL = "https://gamma-api.polymarket.com";
export const POLYMARKET_CLOB_URL = "https://clob.polymarket.com";
export const POLYMARKET_MARKET_WS_URL = "wss://ws-subscriptions-clob.polymarket.com/ws/market";

export interface PolymarketFixtureCandidate {
  id: string;
  sport: string;
  competition: string;
  home: string;
  away: string;
  kickoffAt: string;
}

export interface GammaEvent {
  id: string;
  slug: string | null;
  title: string;
  parentEventId: string | null;
  startsAt: string | null;
  active: boolean;
  closed: boolean;
  archived: boolean;
  updatedAt: string | null;
  markets: readonly Record<string, unknown>[];
  raw: Record<string, unknown>;
}

export interface MatchedGammaEvent {
  event: GammaEvent;
  fixture: PolymarketFixtureCandidate;
  competitionKey: string;
  markets: readonly PolymarketMarketRecord[];
}

export interface NormalisedBook {
  conditionId: string;
  assetId: string;
  sourceTimestamp: string;
  bookHash: string | null;
  bestBidPrice: number | null;
  bestBidSize: number | null;
  bestAskPrice: number | null;
  bestAskSize: number | null;
  midpointPrice: number | null;
  spread: number | null;
  lastTradePrice: number | null;
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function numeric(value: unknown): number | null {
  const parsed =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function stringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(text).filter((item): item is string => item !== null);
  if (typeof value !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.map(text).filter((item): item is string => item !== null)
      : [];
  } catch {
    return [];
  }
}

function recordArray(value: unknown): Record<string, unknown>[] {
  const parsed = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? (() => {
          try {
            return JSON.parse(value) as unknown;
          } catch {
            return [];
          }
        })()
      : [];
  return Array.isArray(parsed)
    ? parsed.map(record).filter((item): item is Record<string, unknown> => item !== null)
    : [];
}

function isoTimestamp(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function marketVersion(value: unknown): PolymarketMarketVersion | null {
  if (value === 1 || value === "1" || value === "v1") return "v1";
  if (value === 2 || value === "2" || value === "v2") return "v2";
  return null;
}

function marketStatus(raw: Record<string, unknown>): PolymarketMarketStatus {
  if (bool(raw["archived"], false)) return "archived";
  if (bool(raw["resolved"], false)) return "resolved";
  if (bool(raw["closed"], false)) return "closed";
  if (bool(raw["active"], true) && bool(raw["acceptingOrders"], false)) return "active";
  return "suspended";
}

export function parseGammaEvent(value: unknown): GammaEvent | null {
  const raw = record(value);
  if (!raw) return null;
  const id = text(raw["id"]);
  const title = text(raw["title"]) ?? text(raw["name"]);
  if (!id || !title) return null;
  // Gamma may return the embedded event markets as a JSON-encoded string.
  const markets = recordArray(raw["markets"]);
  return {
    id,
    slug: text(raw["slug"]),
    title,
    parentEventId:
      typeof raw["parentEventId"] === "string"
        ? text(raw["parentEventId"])
        : typeof raw["parentEventId"] === "number" && Number.isFinite(raw["parentEventId"])
          ? String(raw["parentEventId"])
          : null,
    startsAt:
      markets
        .map((market) => isoTimestamp(market["gameStartTime"]))
        .find((value) => value !== null) ??
      isoTimestamp(raw["gameStartTime"]) ??
      isoTimestamp(raw["eventStartTime"]) ??
      isoTimestamp(raw["startTime"]),
    active: bool(raw["active"], true),
    closed: bool(raw["closed"], false),
    archived: bool(raw["archived"], false),
    updatedAt: isoTimestamp(raw["updatedAt"]),
    markets,
    raw,
  };
}

function normaliseTeam(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en-ZA")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function canonicalCompetition(value: string): string | null {
  const key = value
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
  const aliases: Record<string, string> = {
    "premier-league": "epl",
    "english-premier-league": "epl",
    "uefa-champions-league": "ucl",
    "uefa-europa-league": "uel",
    "uefa-conference-league": "uecl",
    "la-liga": "laliga",
    "serie-a": "seriea",
    "ligue-1": "ligue1",
    "liga-portugal": "primeira",
    "turkish-super-lig": "super-lig",
    "africa-cup-of-nations": "afcon",
    afcon: "afcon",
    "caf-champions-league": "caf-cl",
    "caf-confederation-cup": "caf-cc",
    "caf-world-cup-qualifiers": "wcq-caf",
    "efl-championship": "championship",
    "efl-league-one": "league-one",
    "efl-league-two": "league-two",
    "saudi-pro-league": "saudi-pro",
    "scottish-premiership": "scottish-prem",
    "belgian-pro-league": "belgian-pro",
    "fa-cup": "facup",
    "efl-cup": "eflcup",
  };
  const canonical = aliases[key] ?? key;
  return isPolymarketCompetitionEligible(canonical) ? canonical : null;
}

function eventTeamCandidates(event: GammaEvent): string[][] {
  return recordArray(event.raw["teams"])
    .map((team) =>
      [text(team["name"]), text(team["alias"]), text(team["abbreviation"])].filter(
        (value): value is string => Boolean(value),
      ),
    )
    .filter((candidates) => candidates.length > 0);
}
function teamNamesMatch(left: string, right: string): boolean {
  const a = normaliseTeam(left),
    b = normaliseTeam(right);
  return Boolean(
    a && b && (a === b || (a.length >= 4 && b.includes(a)) || (b.length >= 4 && a.includes(b))),
  );
}
/** The two names in "Home vs. Away", for providers that spell clubs differently from the fixture list. */
function titleSides(title: string): [string, string] | null {
  const parts = title.split(/\s+vs?\.?\s+/i);
  return parts.length === 2 ? [parts[0]!.trim(), parts[1]!.trim()] : null;
}
function sameClub(left: string, right: string): boolean {
  const a = canonicalTeam(left);
  return a !== "" && a === canonicalTeam(right);
}
/** Both clubs, in order, by Puntr's canonical club names. */
function titleNamesFixture(event: GammaEvent, fixture: PolymarketFixtureCandidate): boolean {
  const sides = titleSides(event.title);
  return Boolean(sides && sameClub(sides[0], fixture.home) && sameClub(sides[1], fixture.away));
}
function fixtureTeamMatches(event: GammaEvent, fixtureTeam: string, title: string): boolean {
  const candidates = eventTeamCandidates(event);
  const matchingTeam = candidates.find((team) =>
    team.some((candidate) => teamNamesMatch(fixtureTeam, candidate)),
  );
  if (matchingTeam)
    return matchingTeam.some((candidate) => title.includes(normaliseTeam(candidate)));
  return title.includes(normaliseTeam(fixtureTeam));
}
function fixtureTeamTerms(event: GammaEvent, fixtureTeam: string): string[] {
  const matchingTeam = eventTeamCandidates(event).find((team) =>
    team.some((candidate) => teamNamesMatch(fixtureTeam, candidate)),
  );
  const side = titleSides(event.title)?.find((name) => sameClub(name, fixtureTeam));
  return [
    ...new Set(
      [fixtureTeam, ...(side ? [side] : []), ...(matchingTeam ?? [])]
        .map(normaliseTeam)
        .filter(Boolean),
    ),
  ];
}
export function matchGammaEventToFixture(
  event: GammaEvent,
  fixtures: readonly PolymarketFixtureCandidate[],
): { fixture: PolymarketFixtureCandidate; competitionKey: string } | null {
  // Gamma publishes child collections (e.g. More Markets) and alternate half-time events.
  // Only root fixture events may claim the unique provider/fixture relationship.
  if (!event.active || event.closed || event.archived || event.parentEventId) return null;
  const title = normaliseTeam(event.title);
  const matches = fixtures.filter((fixture) => {
    if (fixture.sport !== "soccer") return false;
    const competitionKey = canonicalCompetition(fixture.competition);
    if (!competitionKey) return false;
    if (
      !titleNamesFixture(event, fixture) &&
      (!fixtureTeamMatches(event, fixture.home, title) ||
        !fixtureTeamMatches(event, fixture.away, title))
    )
      return false;
    if (event.startsAt) {
      const delta = Math.abs(
        new Date(event.startsAt).getTime() - new Date(fixture.kickoffAt).getTime(),
      );
      if (!Number.isFinite(delta) || delta > 18 * 60 * 60 * 1000) return false;
    }
    return true;
  });
  if (matches.length !== 1) return null;
  const fixture = matches[0]!;
  const competitionKey = canonicalCompetition(fixture.competition);
  return competitionKey ? { fixture, competitionKey } : null;
}
/**
 * Goal markets sit in a companion event ("... - More Markets") and carry a declared type and line, so they are read
 * from those fields and never guessed from the wording. Only the 2.5 line is a Puntr market.
 */
function classifyDeclared(
  raw: Record<string, unknown>,
  outcomes: readonly string[],
): { marketType: PolymarketMarketType; selectionKey: string } | null {
  const type = text(raw["sportsMarketType"]);
  const names = outcomes.map((o) => o.toLowerCase());
  if (type === "both_teams_to_score" && names[0] === "yes" && names[1] === "no")
    return { marketType: "both_teams_to_score", selectionKey: "btts" };
  if (
    type === "totals" &&
    numeric(raw["line"]) === 2.5 &&
    names[0] === "over" &&
    names[1] === "under"
  )
    return { marketType: "total_goals", selectionKey: "over_2_5" };
  return null;
}
function classifyMarket(
  question: string,
  fixture: PolymarketFixtureCandidate,
  event: GammaEvent,
): { marketType: PolymarketMarketType; selectionKey: string } | null {
  const q = normaliseTeam(question);
  // PFIE Match Card consumes full-time 1X2 prices only; half-time markets are a different event.
  if (/\b(half[ -]?time|first half|1st half)\b/i.test(question)) return null;
  if (/both teams to score|both teams score|btts/.test(q))
    return { marketType: "both_teams_to_score", selectionKey: "btts" };
  const total = question.toLowerCase().match(/\b(over|under)\s*(\d+(?:\.\d+)?)/);
  if (total)
    return {
      marketType: "total_goals",
      selectionKey: `${total[1]}_${total[2]!.replace(".", "_")}`,
    };
  if (/\b(draw|tie)\b/.test(q)) return { marketType: "match_result", selectionKey: "draw" };
  const homeTerms = fixtureTeamTerms(event, fixture.home);
  const awayTerms = fixtureTeamTerms(event, fixture.away);
  if (homeTerms.some((term) => q.includes(term)) && /\b(win|winner|to win)\b/.test(q))
    return { marketType: "match_result", selectionKey: "home" };
  if (awayTerms.some((term) => q.includes(term)) && /\b(win|winner|to win)\b/.test(q))
    return { marketType: "match_result", selectionKey: "away" };
  return null;
}

export function parseGammaMarkets(
  event: GammaEvent,
  fixture: PolymarketFixtureCandidate,
): PolymarketMarketRecord[] {
  const output: PolymarketMarketRecord[] = [];
  for (const raw of event.markets) {
    const declaredVersion = marketVersion(raw["version"]);
    const hasV1Ids = raw["clobTokenIds"] !== undefined || raw["clob_token_ids"] !== undefined;
    const hasV2Ids = raw["positionIds"] !== undefined || raw["position_ids"] !== undefined;
    // Some CTF/v1 Gamma records omit version. Infer only when one ID family is present;
    // if both families exist, require the explicit version to avoid choosing the wrong asset IDs.
    // A version that is present but not one we support is rejected, never guessed.
    const versionMissing = raw["version"] === undefined || raw["version"] === null;
    const version =
      declaredVersion ??
      (!versionMissing ? null : hasV1Ids && !hasV2Ids ? "v1" : hasV2Ids && !hasV1Ids ? "v2" : null);
    const providerMarketId = text(raw["id"]);
    const conditionId = text(raw["conditionId"]) ?? text(raw["condition_id"]);
    const question = text(raw["question"]);
    const outcomes = stringArray(raw["outcomes"]);
    const ids =
      version === "v2"
        ? stringArray(raw["positionIds"] ?? raw["position_ids"])
        : version === "v1"
          ? stringArray(raw["clobTokenIds"] ?? raw["clob_token_ids"])
          : [];
    if (!version || !providerMarketId || !conditionId || !question) continue;
    if (outcomes.length !== 2 || ids.length !== 2) continue;
    const declared = classifyDeclared(raw, outcomes);
    const yesNo = outcomes[0]!.toLowerCase() === "yes" && outcomes[1]!.toLowerCase() === "no";
    if (!declared && !yesNo) continue;
    // A companion event also holds half-time and team-goal markets; only declared types are taken from it.
    const classification =
      declared ?? (event.parentEventId ? null : classifyMarket(question, fixture, event));
    if (!classification) continue;
    // "Over" is stored in the "yes" position and "Under" in the "no" position.
    const yesIndex = 0;
    const noIndex = 1;
    const active = bool(raw["active"], event.active);
    const closed = bool(raw["closed"], event.closed);
    const archived = bool(raw["archived"], event.archived);
    output.push({
      providerEventId: event.id,
      providerMarketId,
      conditionId,
      slug: text(raw["slug"]),
      question,
      marketType: classification.marketType,
      selectionKey: classification.selectionKey,
      marketVersion: version,
      status: marketStatus({ ...raw, active, closed, archived }),
      acceptingOrders: bool(raw["acceptingOrders"], false),
      enableOrderBook: bool(raw["enableOrderBook"], false),
      volume24h: numeric(raw["volume24hrClob"] ?? raw["volume24hr"] ?? raw["volume24h"]),
      liquidity: numeric(raw["liquidityClob"] ?? raw["liquidityNum"] ?? raw["liquidity"]),
      outcomes: [
        {
          outcomeKey: "yes",
          label: outcomes[yesIndex]!,
          assetId: ids[yesIndex]!,
          assetIdKind: version === "v2" ? "position_id" : "token_id",
          providerIndex: 0,
        },
        {
          outcomeKey: "no",
          label: outcomes[noIndex]!,
          assetId: ids[noIndex]!,
          assetIdKind: version === "v2" ? "position_id" : "token_id",
          providerIndex: 1,
        },
      ],
    });
  }
  return output;
}

export function parseOrderBook(value: unknown): PolymarketOrderBookSnapshot | null {
  const raw = record(value);
  if (!raw) return null;
  const conditionId = text(raw["market"]);
  const assetId = text(raw["asset_id"]);
  const rawTimestamp = numeric(raw["timestamp"]);
  if (!conditionId || !assetId || rawTimestamp === null) return null;
  const timestampMs = rawTimestamp < 10_000_000_000 ? rawTimestamp * 1000 : rawTimestamp;
  const sourceDate = new Date(timestampMs);
  if (Number.isNaN(sourceDate.getTime())) return null;
  const sourceTimestamp = sourceDate.toISOString();
  const levels = (items: unknown): { price: number; size: number }[] =>
    Array.isArray(items)
      ? items
          .map((item) => {
            const level = record(item);
            const price = numeric(level?.["price"]);
            const size = numeric(level?.["size"]);
            return price !== null && size !== null && price >= 0 && price <= 1 && size >= 0
              ? { price, size }
              : null;
          })
          .filter((item): item is { price: number; size: number } => item !== null)
      : [];
  const bids = levels(raw["bids"]);
  const asks = levels(raw["asks"]);
  const bestBid = bids.length ? bids.reduce((a, b) => (b.price > a.price ? b : a)) : null;
  const bestAsk = asks.length ? asks.reduce((a, b) => (b.price < a.price ? b : a)) : null;
  const midpointPrice =
    bestBid && bestAsk && bestBid.price <= bestAsk.price
      ? Number(((bestBid.price + bestAsk.price) / 2).toFixed(8))
      : null;
  return {
    conditionId,
    assetId,
    sourceTimestamp,
    bookHash: text(raw["hash"]),
    bids,
    asks,
    lastTradePrice: (() => {
      const price = numeric(raw["last_trade_price"]);
      return price !== null && price >= 0 && price <= 1 ? price : null;
    })(),
    volume24h: null,
    liquidity: null,
  };
}

export function normaliseOrderBook(book: PolymarketOrderBookSnapshot): NormalisedBook {
  const bestBid = book.bids.length ? book.bids.reduce((a, b) => (b.price > a.price ? b : a)) : null;
  const bestAsk = book.asks.length ? book.asks.reduce((a, b) => (b.price < a.price ? b : a)) : null;
  const crossed = Boolean(bestBid && bestAsk && bestBid.price > bestAsk.price);
  const midpoint =
    bestBid && bestAsk && !crossed
      ? Number(((bestBid.price + bestAsk.price) / 2).toFixed(8))
      : null;
  return {
    conditionId: book.conditionId,
    assetId: book.assetId,
    sourceTimestamp: book.sourceTimestamp,
    bookHash: book.bookHash,
    bestBidPrice: bestBid?.price ?? null,
    bestBidSize: bestBid?.size ?? null,
    bestAskPrice: bestAsk?.price ?? null,
    bestAskSize: bestAsk?.size ?? null,
    midpointPrice: midpoint,
    spread:
      bestBid && bestAsk && !crossed ? Number((bestAsk.price - bestBid.price).toFixed(8)) : null,
    lastTradePrice: book.lastTradePrice,
  };
}

async function getJson<T>(url: string, fetcher: typeof fetch): Promise<T> {
  const response = await fetcher(url, {
    headers: { accept: "application/json", "user-agent": "Puntr-PFIE/1.0" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok)
    throw new Error(`Polymarket API ${response.status} for ${new URL(url).pathname}`);
  return (await response.json()) as T;
}

export async function discoverGammaEvents(options: {
  from: Date;
  to: Date;
  fetcher?: typeof fetch;
  maxPages?: number;
  seriesIds?: readonly (string | null)[];
}): Promise<GammaEvent[]> {
  const fetcher = options.fetcher ?? fetch;
  const events: GammaEvent[] = [];
  const pageSize = 200;
  const maxPages = Math.min(25, Math.max(1, options.maxPages ?? 3));
  const seriesIds = options.seriesIds?.length ? [...new Set(options.seriesIds)] : [null];
  for (const seriesId of seriesIds) {
    for (let page = 0; page < maxPages; page += 1) {
      const url = new URL("/events", POLYMARKET_GAMMA_URL);
      url.searchParams.set("active", "true");
      url.searchParams.set("closed", "false");
      url.searchParams.set("archived", "false");
      if (seriesId) url.searchParams.set("series_id", seriesId);
      else url.searchParams.set("tag_slug", "soccer");
      url.searchParams.set("top_level", "true");
      url.searchParams.set("limit", String(pageSize));
      url.searchParams.set("offset", String(page * pageSize));
      // Filter by scheduled kickoff, not event creation date.
      url.searchParams.set("order", "startDate");
      url.searchParams.set("ascending", "false");
      const payload = await getJson<unknown>(url.toString(), fetcher);
      if (!Array.isArray(payload)) break;
      const parsed = payload
        .map(parseGammaEvent)
        .filter((item): item is GammaEvent => item !== null)
        .filter((event) => {
          if (!event.startsAt) return false;
          const kickoff = Date.parse(event.startsAt);
          return (
            Number.isFinite(kickoff) &&
            kickoff >= options.from.getTime() &&
            kickoff <= options.to.getTime()
          );
        });
      events.push(...parsed);
      if (payload.length < pageSize) break;
    }
  }
  return [...new Map(events.map((event) => [event.id, event])).values()];
}

/** The companion events that hold a match's goal markets, by the main event's slug. A match without one is left out. */
export async function fetchMoreMarkets(
  slugs: readonly string[],
  fetcher: typeof fetch = fetch,
): Promise<Map<string, GammaEvent>> {
  const out = new Map<string, GammaEvent>();
  const wanted = [...new Set(slugs.filter(Boolean))];
  // Each of these events is about 300 KB, so they are asked for a few at a time.
  for (let i = 0; i < wanted.length; i += 5) {
    const url = new URL("/events", POLYMARKET_GAMMA_URL);
    for (const slug of wanted.slice(i, i + 5))
      url.searchParams.append("slug", `${slug}-more-markets`);
    url.searchParams.set("limit", "5");
    const payload = await getJson<unknown>(url.toString(), fetcher);
    if (!Array.isArray(payload)) continue;
    for (const item of payload) {
      const event = parseGammaEvent(item);
      const slug = event?.slug?.replace(/-more-markets$/, "");
      if (event?.parentEventId && slug && wanted.includes(slug)) out.set(slug, event);
    }
  }
  return out;
}

export async function fetchClobOrderBook(
  assetId: string,
  fetcher: typeof fetch = fetch,
): Promise<PolymarketOrderBookSnapshot> {
  const url = new URL("/book", POLYMARKET_CLOB_URL);
  url.searchParams.set("token_id", assetId);
  const payload = await getJson<unknown>(url.toString(), fetcher);
  const book = parseOrderBook(payload);
  if (!book) throw new Error("Polymarket returned an invalid order-book payload");
  return book;
}

export async function fetchClobOrderBooks(
  assetIds: readonly string[],
  fetcher: typeof fetch = fetch,
): Promise<PolymarketOrderBookSnapshot[]> {
  const uniqueIds = [...new Set(assetIds.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) return [];
  const response = await fetcher(new URL("/books", POLYMARKET_CLOB_URL), {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "user-agent": "Puntr-PFIE/1.0",
    },
    body: JSON.stringify(uniqueIds.map((token_id) => ({ token_id }))),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Polymarket CLOB batch API ${response.status}`);
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) throw new Error("Polymarket returned an invalid order-book batch");
  return payload
    .map(parseOrderBook)
    .filter((book): book is PolymarketOrderBookSnapshot => book !== null);
}

export function createMarketWebSocketSubscription(assetIds: readonly string[]): string {
  const unique = [...new Set(assetIds.map((id) => id.trim()).filter(Boolean))];
  if (unique.length === 0) throw new Error("At least one asset ID is required");
  return JSON.stringify({ assets_ids: unique, type: "market" });
}

export function nextWebSocketReconnectDelay(attempt: number): number {
  const safeAttempt = Math.max(0, Math.min(8, Math.floor(attempt)));
  return Math.min(30_000, 1_000 * 2 ** safeAttempt);
}
