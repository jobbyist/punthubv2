import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { MATCH_MODEL_VERSION, type MatchModelV2 } from "@/lib/match/model-v2";

type Row = Record<string, unknown>;
const db = supabaseAdmin as unknown as SupabaseClient;
const record = (value: unknown): value is Row =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function numeric(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function object(value: unknown): Row {
  return record(value) ? value : {};
}

/** Signed-in Match Card read model. Raw member picks and PUNT AI conversations are never returned. */
export const getMatchModel = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ fixtureId: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<MatchModelV2 | null> => {
    const { data: fixture, error: fixtureError } = await db
      .from("fixtures")
      .select("id,sport,status")
      .eq("id", data.fixtureId)
      .maybeSingle();
    if (fixtureError || !fixture || fixture.sport !== "soccer" || fixture.status !== "scheduled")
      return null;

    const { data: prediction, error: predictionError } = await db
      .from("pfie_match_model_predictions")
      .select(
        "id,fixture_id,feature_id,model_version,probabilities,expected_goals,algorithmic_read,confidence_score,confidence_components,prediction_metadata,predicted_at",
      )
      .eq("fixture_id", data.fixtureId)
      .eq("model_version", MATCH_MODEL_VERSION)
      .order("predicted_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (predictionError || !prediction) return null;

    const { data: feature, error: featureError } = await db
      .from("pfie_match_model_features")
      .select("features,coverage_score,created_at")
      .eq("id", prediction.feature_id)
      .maybeSingle();
    if (featureError || !feature) return null;

    const featureData = object(feature.features);
    const modelFeatures = object(featureData["modelFeatures"]);
    const teams = object(featureData["teams"]);
    const research = object(featureData["research"]);
    const home = object(teams["home"]);
    const away = object(teams["away"]);
    const probabilities = object(prediction.probabilities);
    const expectedGoals = object(prediction.expected_goals);
    const confidenceComponents = object(prediction.confidence_components);
    const metadata = object(prediction.prediction_metadata);
    const read = prediction.algorithmic_read;
    if (read !== "home" && read !== "draw" && read !== "away" && read !== "even") return null;

    const sources = Array.isArray(research["sources"])
      ? research["sources"].filter(
          (source): source is Row => record(source) && typeof source["url"] === "string",
        )
      : [];
    const result: MatchModelV2 = {
      version: String(metadata["model_version"] ?? prediction.model_version),
      read,
      confidence: Math.max(0, Math.min(100, numeric(prediction.confidence_score))),
      confidenceMeaning: "evidence_strength_not_win_probability",
      probabilities: {
        home: numeric(probabilities["home"]),
        draw: numeric(probabilities["draw"]),
        away: numeric(probabilities["away"]),
      },
      expectedGoals: {
        home: numeric(expectedGoals["home"]),
        away: numeric(expectedGoals["away"]),
      },
      coverage: {
        historical: numeric(confidenceComponents["historical"]),
        opponentStrength: numeric(confidenceComponents["opponentStrength"]),
        xg: numeric(confidenceComponents["xg"]),
        performance: numeric(confidenceComponents["performance"]),
        teamNews: numeric(confidenceComponents["teamNews"]),
        lineups: numeric(confidenceComponents["lineups"]),
        headToHead: numeric(confidenceComponents["headToHead"]),
        consensus: numeric(confidenceComponents["consensus"]),
        puntPicks: numeric(confidenceComponents["puntPicks"]),
        market: numeric(confidenceComponents["market"]),
        tactics: numeric(confidenceComponents["tactics"]),
        total: numeric(feature.coverage_score),
      },
      home: {
        played: numeric(home["played"]),
        goalsFor: numeric(home["goalsFor"]),
        goalsAgainst: numeric(home["goalsAgainst"]),
        form: String(home["form"] ?? ""),
        strengthIndex: typeof home["strengthIndex"] === "number" ? home["strengthIndex"] : null,
        latestResultAt: typeof home["latestResultAt"] === "string" ? home["latestResultAt"] : null,
      },
      away: {
        played: numeric(away["played"]),
        goalsFor: numeric(away["goalsFor"]),
        goalsAgainst: numeric(away["goalsAgainst"]),
        form: String(away["form"] ?? ""),
        strengthIndex: typeof away["strengthIndex"] === "number" ? away["strengthIndex"] : null,
        latestResultAt: typeof away["latestResultAt"] === "string" ? away["latestResultAt"] : null,
      },
      features: {
        xg: record(modelFeatures["xg"])
          ? (modelFeatures["xg"] as unknown as MatchModelV2["features"]["xg"])
          : null,
        performance: record(modelFeatures["performance"])
          ? (modelFeatures["performance"] as unknown as MatchModelV2["features"]["performance"])
          : null,
        injuries: Array.isArray(modelFeatures["injuries"])
          ? (modelFeatures["injuries"] as MatchModelV2["features"]["injuries"])
          : [],
        lineups: Array.isArray(modelFeatures["lineups"])
          ? (modelFeatures["lineups"] as MatchModelV2["features"]["lineups"])
          : [],
        teamNews: Array.isArray(modelFeatures["teamNews"])
          ? (modelFeatures["teamNews"] as MatchModelV2["features"]["teamNews"])
          : [],
        tactics: record(modelFeatures["tactics"])
          ? (modelFeatures["tactics"] as unknown as MatchModelV2["features"]["tactics"])
          : null,
        headToHead: record(modelFeatures["headToHead"])
          ? (modelFeatures["headToHead"] as MatchModelV2["features"]["headToHead"])
          : { played: 0, homeWins: 0, draws: 0, awayWins: 0 },
        consensus: record(modelFeatures["consensus"])
          ? (modelFeatures["consensus"] as unknown as MatchModelV2["features"]["consensus"])
          : null,
        puntPicks: record(modelFeatures["puntPicks"])
          ? (modelFeatures["puntPicks"] as unknown as MatchModelV2["features"]["puntPicks"])
          : null,
        market: record(modelFeatures["market"])
          ? (modelFeatures["market"] as MatchModelV2["features"]["market"])
          : null,
        sourceCount: numeric(modelFeatures["sourceCount"], sources.length),
        sources: Array.isArray(modelFeatures["sources"])
          ? (modelFeatures["sources"] as MatchModelV2["features"]["sources"])
          : sources.map((source) => ({
              title: String(source["title"] ?? source["domain"] ?? "Source"),
              url: String(source["url"]),
              domain: String(source["domain"] ?? ""),
            })),
        researchedAt:
          typeof research["researchedAt"] === "string"
            ? research["researchedAt"]
            : typeof object(modelFeatures["puntPicks"])["researchedAt"] === "string"
              ? String(object(modelFeatures["puntPicks"])["researchedAt"])
              : null,
      },
      generatedAt: String(metadata["generated_at"] ?? prediction.predicted_at),
    };
    return result;
  });
