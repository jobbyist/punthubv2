"""PFIE market-data contract mirrored from src/lib/pfie/markets/types.ts.

For offline research and data-validation tooling only. Production ingestion and writes
remain in the TypeScript server runtime and Supabase service-role boundary. No trading,
wallet or order-placement functionality is represented here.
"""

from typing import Literal, NotRequired, TypedDict

ProviderKind = Literal["prediction_market", "bookmaker"]
PriceFormat = Literal["probability", "decimal_odds"]
PriceBasis = Literal["midpoint", "best_ask", "bookmaker_decimal"]
MarketType = Literal["match_result", "both_teams_to_score", "total_goals", "other"]
OutcomeKey = Literal["yes", "no"]
MarketVersion = Literal["v1", "v2"]
AssetIdKind = Literal["token_id", "position_id"]


class OddsFixtureRef(TypedDict):
    fixtureId: str
    sport: Literal["soccer"]
    competition: str
    home: str
    away: str
    kickoffAt: str


class OddsProviderQuote(TypedDict):
    providerKey: str
    providerName: str
    sourceKind: ProviderKind
    fixtureId: str
    marketType: MarketType
    selectionKey: str
    sourcePrice: float
    priceFormat: PriceFormat
    impliedProbability: float
    decimalEquivalent: float
    priceBasis: PriceBasis
    sourceTimestamp: str
    observedAt: str
    volume24h: NotRequired[float | None]
    liquidity: NotRequired[float | None]
    spread: NotRequired[float | None]


class OrderBookLevel(TypedDict):
    price: float
    size: float


class PolymarketOrderBookSnapshot(TypedDict):
    conditionId: str
    assetId: str
    sourceTimestamp: str
    bookHash: str | None
    bids: list[OrderBookLevel]
    asks: list[OrderBookLevel]
    lastTradePrice: float | None
    volume24h: float | None
    liquidity: float | None
