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
  readonly sou¶»§q«^