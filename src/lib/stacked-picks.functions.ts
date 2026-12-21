import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type StackedMarket = "1X2" | "BTTS" | "OU25";
export type StackedLeg = { market: StackedMarket; selection: string };

export interface StackedLegQuote extends StackedLeg {
  impliedProbability: number;
  decimalOdds: number;
}

export interface StackedQuote {
  ok: true;
  fixtureId: string;
  modelVersion: string;
  modelPredictedAt: string;
  expectedGoals: { home: number; away: number };
  impliedProbability: number;
  decimalOdds: number;
  legs: StackedLegQuote[];
  pricingMethod: "pfie_joint_scoreline_probability";
}

export type StackedQuoteResult =
  | StackedQuote
  | { ok: false; reason: string };

export interface StackedPickRecord {
  id: string;
  fixture_id: string;
  legs: StackedLeg[];
  combined_odds: number;
  combined_probability: number;
  result: "won" | "lost" | "void" | null;
  units: number | null;
  created_at: string;
  settled_at: string | null;
}

const legSchema = z.object({
  market: z.enum(["1X2", "BTTS", "OU25"]),
  selection: z.string().min(1).max(12),
});

const quoteInput = z.object({
  fixtureId: z.string().uuid(),
  legs: z.array(legSchema).min(2).max(3),
});

const reasonFromError = (message: string) => {
  const known = [
    "fixture_unavailable",
    "fixture_locked",
    "invalid_legs",
    "invalid_selection",
    "duplicate_market",
    "model_unavailable",
    "combination_not_priced",
    "combination_out_of_range",
    "account_restricted",
    "email_not_confirmed",
    "daily_limit",
    "duplicate_stacked_pick",
  ];
  return known.find((reason) => message.includes(reason)) ?? "unavailable";
};

/** Quotes are generated on the server by the same database function used when a pick is locked. */
export const quoteStackedPick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => quoteInput.parse(input))
  .handler(async ({ data, context }): Promise<StackedQuoteResult> => {
    const db = context.supabase as unknown as SupabaseClient;
    const { data: raw, error } = await db.rpc("quote_stacked_pick", {
      p_fixture_id: data.fixtureId,
      p_legs: data.legs,
    });
    if (error) return { ok: false, reason: reasonFromError(error.message) };
    const result = raw as StackedQuoteResult | null;
    return result ?? { ok: false, reason: "unavailable" };
  });

/** Creates an immutable, append-only prediction record. The database recalculates price before insertion. */
export const createStackedPick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => quoteInput.parse(input))
  .handler(async ({ data, context }): Promise<
    | { ok: true; pick: StackedPickRecord }
    | { ok: false; reason: string }
  > => {
    const db = context.supabase as unknown as SupabaseClient;
    const { data: raw, error } = await db.rpc("create_stacked_pick", {
      p_fixture_id: data.fixtureId,
      p_legs: data.legs,
    });
    if (error) return { ok: false, reason: reasonFromError(error.message) };
    if (!raw || typeof raw !== "object") return { ok: false, reason: "unavailable" };
    const row = raw as Record<string, unknown>;
    return {
      ok: true,
      pick: {
        id: String(row["id"]),
        fixture_id: String(row["fixture_id"]),
        legs: row["legs"] as StackedLeg[],
        combined_odds: Number(row["combined_odds"]),
        combined_probability: Number(row["combined_probability"]),
        result: (row["result"] as StackedPickRecord["result"]) ?? null,
        units: row["units"] === null ? null : Number(row["units"]),
        created_at: String(row["created_at"]),
        settled_at: typeof row["settled_at"] === "string" ? row["settled_at"] : null,
      },
    };
  });

/** The member's own recent combinations for this fixture, used to keep the match-room view persistent. */
export const getMyStackedPicks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ fixtureId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<StackedPickRecord[]> => {
    const db = context.supabase as unknown as SupabaseClient;
    const { data: rows, error } = await db
      .from("stacked_pick_history")
      .select("id,fixture_id,legs,combined_odds,combined_probability,result,units,created_at,settled_at")
      .eq("fixture_id", data.fixtureId)
      .order("created_at", { ascending: false })
      .limit(10);
    if (error) throw error;
    return (rows ?? []).map((row) => ({
      id: String(row["id"]),
      fixture_id: String(row["fixture_id"]),
      legs: row["legs"] as StackedLeg[],
      combined_odds: Number(row["combined_odds"]),
      combined_probability: Number(row["combined_probability"]),
      result: (row["result"] as StackedPickRecord["result"]) ?? null,
      units: row["units"] === null ? null : Number(row["units"]),
      created_at: String(row["created_at"]),
      settled_at: typeof row["settled_at"] === "string" ? row["settled_at"] : null,
    }));
  });
