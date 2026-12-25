/**
 * Canonical PFIE prediction-market types.
 * Kept separate from public.market_odds and the bookmaker reference-odds pipeline.
 */
export const POLYMARKET_PROVIDER_KEY = "polymarket" as const;

export type OddsProviderKind = "prediction_market" | "bookmaker";
export type OddsPriceFormat = "probability" | "decimal_odds";
export type OddsPriceBasis = "midpoint" | "best_ask" | "bookmaker_decimal";

export type PolymarketMarketType = "match_result" | "both_teams_to_score" | "total_goals" | "other";

export type PolymarketOutcomeKey = "yes" | "no";
export type PolymarketMarketVersion = "v1" | "v2";
export type PolymarketAssetIdKind = "token_id" | "position_id";
export type PolymarketMarketStatus = "active" | "suspended" | "closed" | "archived" | "resolved";

export interface OddsFixtureRef {
  fixtureId: string;
  sport: "soccer";
  competition: string;
  home: string;
  away: string;
  kickoffAt: string;
}

export interface OddsProviderQuote {
  providerKey: string;
  providerName: string;
  sourceKind: OddsProviderKind;
  fixtureId: string;
  marketType: PolymarketMarketType;
  selectionKey: string;
  sourcePrice: number;
  priceFormat: OddsPriceFormat;
  impliedProbability: number;
  decimalEquivalent: number;
  priceBasis: OddsPriceBasis;
  sourceTimestamp: string;
  observedAt: string;
  volume24h?: number | null;
  liquidity?: number | null;
  spread?: number | null;
}

export interface OddsProvider {
  readonly key: string;
  readonly displayName: string;
  readonly sourceKind: OddsProviderKind;
  supportsCompetition(competition: string): boolean;
  getQuotes(
    fixtures: readonly OddsFixtureRef[],
    options?: { marketTypes?: readonly PolymarketMarketType[] },
  ): Promise<OddsProviderQuote[]>;
}

export interface PolymarketOutcomeAsset {
  outcomeKey: PolymarketOutcomeKey;
  label: string;
  assetId: string;
  assetIdKind: PolymarketAssetIdKind;
  providerIndex: 0 | 1;
}

export interface PolymarketMarketRecord {
  providerEventId: string;
  providerMarketId: string;
  conditionId: string;
  slug: string | null;
  question: string;
  marketType: PolymarketMarketType;
  selectionKey: string;
  marketVersion: PolymarketMarketVersion;
  status: PolymarketMarketStatus;
  acceptingOrders: boolean;
  enableOrderBook: boolean;
  volume24h: number | null;
  liquidity: number | null;
  outcomes: readonly PolymarketOutcomeAsset[];
}

export interface PolymarketOrderBookLevel {
  price: number;
  size: number;
}

export interface PolymarketOrderBookSnapshot {
  conditionId: string;
  assetId: string;
  sourceTimestamp: string;
  bookHash: string | null;
  bids: readonly PolymarketOrderBookLevel[];
  asks: readonly PolymarketOrderBookLevel[];
  lastTradePrice: number | null;
  volume24h: number | null;
  liquidity: number | null;
}

export interface PolymarketMarketObservation {
  marketOutcomeId: string;
  sourceTimestamp: string;
  observedAt: string;
  bookHash: string | null;
  bestBidPrice: number | null;
  bestBidSize: number | null;
  bestAskPrice: number | null;
  bestAskSize: number | null;
  midpointPrice: number | null;
  spread: number | null;
  lastTradePrice: number | null;
  volume24h: number | null;
  liquidity: number | null;
  selectedPrice: number | null;
  selectedPriceBasis: "midpoint";
  decimalEquivalent: number | null;
  isEligible: boolean;
  ineligibleReason: string | null;
}
