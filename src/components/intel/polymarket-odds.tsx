import { useEffect, useState } from "react";
import { pct, odds } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { isPolymarketCompetitionEligible } from "@/lib/polymarket";

export interface PolymarketOutcomePrice {
  /** Decimal-equivalent price, calculated as 1 / implied probability. */
  decimalEquivalent: number;
  /** Raw implied probability represented by the selected market price. */
  impliedProbability: number;
}

export interface PolymarketComparison {
  status: "available" | "stale" | "illiquid" | "unavailable";
  outcomes: {
    home: PolymarketOutcomePrice | null;
    draw: PolymarketOutcomePrice | null;
    away: PolymarketOutcomePrice | null;
  };
  updatedAt?: string | null;
}

const POLYMARKET_LOGO = "/brand/polymarket-logo.webp";

const DEMO_COMPARISON: PolymarketComparison = {
  status: "available",
  outcomes: {
    home: { decimalEquivalent: 2, impliedProbability: 0.5 },
    draw: { decimalEquivalent: 3.33, impliedProbability: 0.3 },
    away: { decimalEquivalent: 5, impliedProbability: 0.2 },
  },
};

function validPrice(
  value: PolymarketOutcomePrice | null | undefined,
): value is PolymarketOutcomePrice {
  return Boolean(
    value &&
    Number.isFinite(value.decimalEquivalent) &&
    value.decimalEquivalent > 1 &&
    Number.isFinite(value.impliedProbability) &&
    value.impliedProbability > 0 &&
    value.impliedProbability <= 1,
  );
}

export function PolymarketOddsPanel({
  homeT¶»§q«^