import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { CONSENT_NOTICE_VERSION } from "@/lib/consent";
import {
  buildMatchModel,
  MATCH_MODEL_VERSION,
  type ConsensusSignal,
  type MatchModelInput,
  type MatchResearch,
  type MatchResultRow,
  type StandingsRow,
} from "@/lib/match/model-v2";
import { getOddsQuotesForFixtures } from "@/lib/pfie/markets/provider.server";
import type { OddsFixtureRef, OddsProviderQuote } from "@/lib/pfie/markets/types";
import { isVerifiedSource } from "@/lib/punt-ai-research";
import { extractMatchResearch } from "./research.server";

type Row = Record<string, unknown>;
const db = supabaseAdmin as unknown as SupabaseClient;
const LOOKAHEAD_HOURS = 168;
const MAX_FIXTURES_PER_RUN = 40;
const MAX_RESEARCH_EXTRACTIONS_PER_RUN = 2;
const MAX_RESEARCH_AGE_MS = 36 * 60 * 60 * 1000;

function rows(value: unknown): Row[] {
  return Array.isArray(value)
    ? value.filter((item): item is Row => !!item && typeof item === "object")
    : [];
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function number(value: unknown): number | null {
  const parsed =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function isRecord(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function quoteList(values: string[]): string {
  return values.map((value) => `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",");
}

function hash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

async function startRun(): Promise<string> {
  const { data, error } = await db
    .from("pfie_match_model_runs")
    .insert({ model_version: MATCH_MODEL_VERSION, status: "running" })
    .select("id")
    .single();
  if (error || !data)
    throw new Error(`Unable to start PFIE match-model run: ${error?.message ?? "missing_run"}`);
  return String(data.id);
}

async function finishRun(
  id: string,
  status: "succeeded" | "partial" | "failed",
  metadata: Record<string, unknown>,
  errors: string[],
): Promise<void> {
  const { error } = await db
    .from("pfie_match_model_runs")
    .update({
      status,
      finished_at: new Date().toISOString(),
      metadata,
      errors: errors.slice(0, 30).map((item) => item.slice(0, 500)),
    })
    .eq("id", id);
  if (error) throw new Error(`Unable to finish PFIE match-model run: ${error.message}`);
}

async function loadHistory(
  home: string,
  away: string,
  kickoffAt: string,
): Promise<MatchResultRow[]> {
  const names = quoteList([home, away]);
  const { data, error } = await db
    .from("completed_matches")
    .select("id,competition,home,away,kickoff_at,home_score,away_score")
    .or(`home.in.(${names}),away.in.(${names})`)
    .lt("kickoff_at", kickoffAt)
    .order("kickoff_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`PFIE completed-match history: ${error.message}`);
  return rows(data).map((row) => ({
    id: String(row["id"]),
    competition: String(row["competition"] ?? ""),
    home: String(row["home"] ?? ""),
    away: String(row["away"] ?? ""),
    kickoff_at: String(row["kickoff_at"] ?? ""),
    home_score: number(row["home_score"]),
    away_score: number(row["away_score"]),
  }));
}

function relevantHistory(rows: MatchResultRow[], home: string, away: string): MatchResultRow[] {
  const h = home.trim().toLocaleLowerCase();
  const a = away.trim().toLocaleLowerCase();
  const byId = new Map<string, MatchResultRow>();
  const homeRows = rows
    .filter(
      (row) =>
        row.home.trim().toLocaleLowerCase() === h || row.away.trim().toLocaleLowerCase() === h,
    )
    .slice(0, 10);
  const awayRows = rows
    .filter(
      (row) =>
        row.home.trim().toLocaleLowerCase() === a || row.away.trim().toLocaleLowerCase() === a,
    )
    .slice(0, 10);
  const meetings = rows
    .filter(
      (row) =>
        (row.home.trim().toLocaleLowerCase() === h && row.away.trim().toLocaleLowerCase() === a) ||
        (row.home.trim().toLocaleLowerCase() === a && row.away.trim().toLocaleLowerCase() === h),
    )
    .slice(0, 5);
  for (const row of [...homeRows, ...awayRows, ...meetings]) byId.set(row.id, row);
  return [...byId.values()].sort(
    (left, right) => Date.parse(right.kickoff_at) - Date.parse(left.kickoff_at),
  );
}

async function loadStandings(competition: string): Promise<StandingsRow[]> {
  const { data, error } = await db
    .from("league_standings")
    .select("team,played,points,synced_at")
    .eq("competition", competition)
    .order("synced_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`PFIE standings: ${error.message}`);
  const now = Date.now();
  return rows(data).flatMap((row) => {
    const syncedAt = text(row["synced_at"]);
    if (!syncedAt || now - Date.parse(syncedAt) > 7 * 86_400_000) return [];
    const played = number(row["played"]);
    const points = number(row["points"]);
    const team = text(row["team"]);
    if (!team || played === null || points === null || played <= 0) return [];
    return [{ team, played, points, synced_at: syncedAt }];
  });
}

async function loadWriteup(fixtureId: string): Promise<{
  answer: string;
  sources: unknown;
  researchedAt: string;
} | null> {
  const { data, error } = await db
    .from("punt_ai_writeups")
    .select("answer,sources,researched_at")
    .eq("fixture_id", fixtureId)
    .eq("language", "en")
    .maybeSingle();
  if (error) throw new Error(`PUNT AI match write-up: ${error.message}`);
  if (!data || typeof data.answer !== "string" || typeof data.researched_at !== "string")
    return null;
  const age = Date.now() - Date.parse(data.researched_at);
  if (!Number.isFinite(age) || age < -30_000 || age > MAX_RESEARCH_AGE_MS) return null;
  return { answer: data.answer, sources: data.sources, researchedAt: data.researched_at };
}

async function loadPreviousResearch(
  fixtureId: string,
  writeupHash: string | null,
): Promise<{ found: boolean; research: MatchResearch | null }> {
  if (!writeupHash) return { found: false, research: null };
  const { data, error } = await db
    .from("pfie_match_model_features")
    .select("features")
    .eq("fixture_id", fixtureId)
    .eq("model_version", MATCH_MODEL_VERSION)
    .eq("writeup_hash", writeupHash)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data || !isRecord(data.features) || !("research" in data.features)) {
    return { found: false, research: null };
  }
  const research = data.features["research"];
  return {
    found: true,
    research: isRecord(research) ? (research as unknown as MatchResearch) : null,
  };
}

async function loadResearch(
  fixture: Row,
  writeup: Awaited<ReturnType<typeof loadWriteup>>,
  writeupHash: string | null,
  extractionBudget: { used: number },
): Promise<{ research: MatchResearch | null; deferred: boolean }> {
  if (!writeup) return { research: null, deferred: false };
  const previous = await loadPreviousResearch(String(fixture["id"]), writeupHash);
  if (previous.found) return { research: previous.research, deferred: false };
  if (extractionBudget.used >= MAX_RESEARCH_EXTRACTIONS_PER_RUN) {
    return { research: null, deferred: true };
  }
  extractionBudget.used += 1;
  const research = await extractMatchResearch({
    answer: writeup.answer,
    sources: writeup.sources,
    researchedAt: writeup.researchedAt,
    home: String(fixture["home"]),
    away: String(fixture["away"]),
    competition: String(fixture["competition"]),
  });
  return { research, deferred: false };
}

function selectionSide(
  selection: string,
  home: string,
  away: string,
): "home" | "draw" | "away" | null {
  const value = selection.trim().toLocaleLowerCase();
  if (["home", "1", "1x2_home"].includes(value) || value === home.trim().toLocaleLowerCase())
    return "home";
  if (["draw", "x", "tie"].includes(value)) return "draw";
  if (["away", "2", "1x2_away"].includes(value) || value === away.trim().toLocaleLowerCase())
    return "away";
  return null;
}

async function loadPuntPicksResearch(
  fixtureId: string,
  kickoffAt: string,
): Promise<MatchModelInput["puntPicks"]> {
  if (Date.parse(kickoffAt) <= Date.now()) return null;
  const { data, error } = await db
    .from("puntpicks_research")
    .select("lean,strength,summary,sources,researched_at")
    .eq("fixture_id", fixtureId)
    .maybeSingle();
  if (error) throw new Error(`PuntPicks research signal: ${error.message}`);
  if (!data || !["home", "draw", "away"].includes(String(data.lean))) return null;
  const researchedAt = text(data.researched_at);
  const strength = number(data.strength);
  const summary = text(data.summary);
  const age = researchedAt ? Date.now() - Date.parse(researchedAt) : Infinity;
  if (
    !researchedAt ||
    !Number.isFinite(age) ||
    age < -30_000 ||
    age > MAX_RESEARCH_AGE_MS ||
    strength === null ||
    strength < 0 ||
    strength > 100 ||
    !summary
  )
    return null;

  const sources = rows(data.sources).flatMap((source) => {
    const url = text(source["url"]);
    if (!url || !isVerifiedSource(url)) return [];
    let domain = "";
    try {
      domain = new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return [];
    }
    return [{ title: text(source["title"]) ?? domain, url, domain }];
  });
  if (new Set(sources.map((source) => source.domain)).size < 2) return null;
  return {
    lean: data.lean as "home" | "draw" | "away",
    strength,
    summary: summary.slice(0, 500),
    researchedAt,
    sources: sources.slice(0, 6),
  };
}

async function loadConsentedConsensus(
  fixtureId: string,
  home: string,
  away: string,
): Promise<ConsensusSignal | null> {
  const { data, error } = await db
    .from("visible_predictions")
    .select("user_id,market,selection,created_at")
    .eq("fixture_id", fixtureId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Visible match-pick consensus: ${error.message}`);
  const picks = rows(data).filter((pick) => {
    const market = String(pick["market"] ?? "")
      .toLocaleLowerCase()
      .replace(/[^a-z0-9]/g, "");
    return ["1x2", "matchresult", "matchwinner", "fulltimeresult"].includes(market);
  });
  if (!picks.length) return null;
  const userIds = [
    ...new Set(picks.map((pick) => text(pick["user_id"])).filter((id): id is string => !!id)),
  ];
  if (!userIds.length) return null;

  const [consents, profiles] = await Promise.all([
    db
      .from("current_consents")
      .select("user_id")
      .eq("purpose", "pfie_learning")
      .eq("granted", true)
      .eq("notice_version", CONSENT_NOTICE_VERSION)
      .in("user_id", userIds),
    db
      .from("profiles")
      .select("id,is_ai_participant")
      .eq("is_ai_participant", false)
      .in("id", userIds),
  ]);
  if (consents.error) throw new Error(`PFIE learning consent lookup: ${consents.error.message}`);
  if (profiles.error) throw new Error(`PFIE member-type lookup: ${profiles.error.message}`);
  const consented = new Set(rows(consents.data).map((row) => String(row["user_id"])));
  const genuine = new Set(rows(profiles.data).map((row) => String(row["id"])));
  const latestByUser = new Map<string, "home" | "draw" | "away">();
  for (const pick of picks) {
    const userId = text(pick["user_id"]);
    const selection = text(pick["selection"]);
    if (
      !userId ||
      !selection ||
      !consented.has(userId) ||
      !genuine.has(userId) ||
      latestByUser.has(userId)
    )
      continue;
    const side = selectionSide(selection, home, away);
    if (side) latestByUser.set(userId, side);
  }
  const counts = { home: 0, draw: 0, away: 0 };
  for (const side of latestByUser.values()) counts[side] += 1;
  const count = counts.home + counts.draw + counts.away;
  return count ? { count, ...counts } : null;
}

function evidenceFor(input: {
  research: MatchResearch | null;
  history: MatchResultRow[];
  standings: StandingsRow[];
  consensus: ConsensusSignal | null;
  quotes: OddsProviderQuote[];
  puntPicks: MatchModelInput["puntPicks"];
}) {
  const evidence: Row[] = [];
  for (const [index, source] of (input.research?.sources ?? []).entries()) {
    evidence.push({
      source_kind: "punt_ai_match_writeup",
      feature_key: "match_research",
      source_index: index,
      source_url: source.url,
      source_domain: source.domain,
      observed_at: input.research?.researchedAt ?? null,
    });
  }
  if (input.history.length) {
    evidence.push({
      source_kind: "pfie_verified_results",
      feature_key: "form_head_to_head_opponent_strength",
      observed_at: input.history[0]?.kickoff_at ?? null,
      records: input.history.length,
    });
  }
  if (input.standings.length) {
    evidence.push({
      source_kind: "pfie_standings",
      feature_key: "opponent_strength",
      observed_at:
        input.standings
          .map((row) => row.synced_at)
          .filter(Boolean)
          .sort()
          .at(-1) ?? null,
      records: input.standings.length,
    });
  }
  if (input.consensus?.count) {
    evidence.push({
      source_kind: "consented_human_consensus",
      feature_key: "crowd_consensus",
      participant_count: input.consensus.count,
    });
  }
  if (input.puntPicks) {
    evidence.push({
      source_kind: "puntpicks_research",
      feature_key: "expert_research_lean",
      lean: input.puntPicks.lean,
      strength: input.puntPicks.strength,
      researched_at: input.puntPicks.researchedAt,
      sources: input.puntPicks.sources,
    });
  }
  if (input.quotes.length) {
    evidence.push({
      source_kind: "polymarket",
      feature_key: "prediction_market_consensus",
      provider_key: "polymarket",
      source_timestamps: input.quotes.map((quote) => quote.sourceTimestamp),
    });
  }
  return evidence;
}

async function processFixture(
  fixture: Row,
  extractionBudget: { used: number },
): Promise<{ stored: boolean; reason?: string }> {
  const id = String(fixture["id"]);
  const home = String(fixture["home"]);
  const away = String(fixture["away"]);
  const competition = String(fixture["competition"]);
  const kickoffAt = String(fixture["kickoff_at"]);
  const [allHistory, standings, writeup, consensus, puntPicks] = await Promise.all([
    loadHistory(home, away, kickoffAt),
    loadStandings(competition),
    loadWriteup(id),
    loadConsentedConsensus(id, home, away),
    loadPuntPicksResearch(id, kickoffAt),
  ]);
  const history = relevantHistory(allHistory, home, away);
  const homeHistoryCount = history.filter(
    (row) =>
      row.home.trim().toLocaleLowerCase() === home.trim().toLocaleLowerCase() ||
      row.away.trim().toLocaleLowerCase() === home.trim().toLocaleLowerCase(),
  ).length;
  const awayHistoryCount = history.filter(
    (row) =>
      row.home.trim().toLocaleLowerCase() === away.trim().toLocaleLowerCase() ||
      row.away.trim().toLocaleLowerCase() === away.trim().toLocaleLowerCase(),
  ).length;
  if (homeHistoryCount < 3 || awayHistoryCount < 3) {
    return { stored: false, reason: "insufficient_verified_history" };
  }
  const writeupHash = writeup
    ? hash({ answer: writeup.answer, sources: writeup.sources, researchedAt: writeup.researchedAt })
    : null;
  const researchResult = await loadResearch(fixture, writeup, writeupHash, extractionBudget);
  const research = researchResult.research;
  const persistedWriteupHash = researchResult.deferred ? null : writeupHash;
  const fixtureRef: OddsFixtureRef = {
    fixtureId: id,
    sport: "soccer",
    competition,
    home,
    away,
    kickoffAt,
  };
  const quotes = await getOddsQuotesForFixtures([fixtureRef]).catch((error: unknown) => {
    console.warn(
      "PFIE match model Polymarket signal unavailable",
      error instanceof Error ? error.message : "unknown_error",
    );
    return [];
  });
  const modelInput: MatchModelInput = {
    fixture: { id, home, away, competition, kickoffAt },
    history,
    standings,
    research,
    consensus,
    puntPicks,
    polymarketQuotes: quotes,
  };
  const model = buildMatchModel(modelInput);
  if (!model) return { stored: false, reason: "insufficient_verified_history" };

  const features = {
    history,
    standings,
    research,
    consensus,
    puntPicks,
    marketQuotes: quotes,
    modelFeatures: model.features,
    teams: { home: model.home, away: model.away },
  };
  const evidence = evidenceFor({ research, history, standings, consensus, puntPicks, quotes });
  const featureHash = hash(features);
  const { data: featureRow, error: featureError } = await db
    .from("pfie_match_model_features")
    .upsert(
      {
        fixture_id: id,
        model_version: MATCH_MODEL_VERSION,
        feature_hash: featureHash,
        writeup_hash: persistedWriteupHash,
        features,
        evidence,
        coverage_score: model.coverage.total,
        source_observed_at: {
          writeup: research?.researchedAt ?? null,
          latest_result: history[0]?.kickoff_at ?? null,
          standings:
            standings
              .map((row) => row.synced_at)
              .filter(Boolean)
              .sort()
              .at(-1) ?? null,
          market:
            quotes
              .map((quote) => quote.sourceTimestamp)
              .sort()
              .at(-1) ?? null,
        },
      },
      { onConflict: "fixture_id,model_version,feature_hash" },
    )
    .select("id")
    .single();
  if (featureError || !featureRow)
    throw new Error(
      `PFIE match-model feature persistence: ${featureError?.message ?? "missing_feature_row"}`,
    );

  const { error: predictionError } = await db.from("pfie_match_model_predictions").upsert(
    {
      fixture_id: id,
      feature_id: featureRow.id,
      model_version: MATCH_MODEL_VERSION,
      probabilities: model.probabilities,
      expected_goals: model.expectedGoals,
      algorithmic_read: model.read,
      confidence_score: model.confidence,
      confidence_components: model.coverage,
      prediction_metadata: {
        confidence_meaning: model.confidenceMeaning,
        model_version: model.version,
        generated_at: model.generatedAt,
      },
      predicted_at: model.generatedAt,
    },
    { onConflict: "fixture_id,model_version,feature_id" },
  );
  if (predictionError)
    throw new Error(`PFIE match-model prediction persistence: ${predictionError.message}`);
  return { stored: true };
}

async function evaluateCompletedPredictions(): Promise<number> {
  const { data: predictionData, error: predictionError } = await db
    .from("pfie_match_model_predictions")
    .select("id,fixture_id,probabilities")
    .eq("model_version", MATCH_MODEL_VERSION)
    .order("predicted_at", { ascending: false })
    .limit(1_000);
  if (predictionError)
    throw new Error(`PFIE model evaluation predictions: ${predictionError.message}`);
  const predictions = rows(predictionData);
  const fixtureIds = [
    ...new Set(
      predictions
        .map((prediction) => text(prediction["fixture_id"]))
        .filter((id): id is string => !!id),
    ),
  ];
  if (!fixtureIds.length) return 0;

  const { data: resultData, error: resultError } = await db
    .from("completed_matches")
    .select("id,home,away,kickoff_at,home_score,away_score")
    .in("id", fixtureIds);
  if (resultError) throw new Error(`PFIE verified-result label lookup: ${resultError.message}`);
  const results = new Map(rows(resultData).map((result) => [String(result["id"]), result]));
  const evaluations: Row[] = [];

  for (const prediction of predictions) {
    const fixtureId = text(prediction["fixture_id"]);
    const verified = fixtureId ? results.get(fixtureId) : null;
    if (
      !fixtureId ||
      !verified ||
      number(verified["home_score"]) === null ||
      number(verified["away_score"]) === null
    )
      continue;
    const probability = isRecord(prediction["probabilities"]) ? prediction["probabilities"] : {};
    const home = number(probability["home"]);
    const draw = number(probability["draw"]);
    const away = number(probability["away"]);
    if (home === null || draw === null || away === null) continue;

    const homeScore = number(verified["home_score"]) as number;
    const awayScore = number(verified["away_score"]) as number;
    const actual = homeScore > awayScore ? "home" : homeScore < awayScore ? "away" : "draw";
    const target = {
      home: actual === "home" ? 1 : 0,
      draw: actual === "draw" ? 1 : 0,
      away: actual === "away" ? 1 : 0,
    };
    const brier =
      Math.pow(home - target.home, 2) +
      Math.pow(draw - target.draw, 2) +
      Math.pow(away - target.away, 2);
    const actualProbability = actual === "home" ? home : actual === "draw" ? draw : away;
    const logLoss = -Math.log(Math.max(0.000001, Math.min(1, actualProbability)));
    evaluations.push({
      prediction_id: prediction["id"],
      fixture_id: fixtureId,
      actual_home_score: homeScore,
      actual_away_score: awayScore,
      actual_result: actual,
      brier_score: Number(brier.toFixed(8)),
      log_loss: Number(logLoss.toFixed(8)),
      label_provenance: {
        source: "completed_matches",
        result_id: verified["id"],
        verified_fixture_id: fixtureId,
      },
    });
  }

  for (let offset = 0; offset < evaluations.length; offset += 250) {
    const { error } = await db
      .from("pfie_match_model_evaluations")
      .upsert(evaluations.slice(offset, offset + 250), { onConflict: "prediction_id" });
    if (error) throw new Error(`PFIE model evaluation persistence: ${error.message}`);
  }
  return evaluations.length;
}

export async function runPfieMatchModelIngestion(): Promise<Record<string, unknown>> {
  const runId = await startRun();
  const now = new Date();
  const to = new Date(now.getTime() + LOOKAHEAD_HOURS * 3_600_000);
  const { data, error } = await db
    .from("fixtures")
    .select("id,sport,competition,home,away,kickoff_at,status")
    .eq("sport", "soccer")
    .eq("status", "scheduled")
    .gte("kickoff_at", now.toISOString())
    .lt("kickoff_at", to.toISOString())
    .order("kickoff_at", { ascending: true })
    .limit(200);
  if (error) {
    await finishRun(runId, "failed", { fixture_count: 0, stored: 0 }, [error.message]);
    throw error;
  }

  const candidates = rows(data);
  const fixtureIds = candidates.map((fixture) => String(fixture["id"]));
  const { data: previousPredictions, error: previousError } = fixtureIds.length
    ? await db
        .from("pfie_match_model_predictions")
        .select("fixture_id,predicted_at")
        .eq("model_version", MATCH_MODEL_VERSION)
        .in("fixture_id", fixtureIds)
        .order("predicted_at", { ascending: false })
        .limit(2_000)
    : { data: [], error: null };
  if (previousError) {
    await finishRun(runId, "failed", { fixture_count: candidates.length, stored: 0 }, [
      previousError.message,
    ]);
    throw previousError;
  }
  const latestByFixture = new Map<string, number>();
  for (const prediction of rows(previousPredictions)) {
    const fixtureId = text(prediction["fixture_id"]);
    const predictedAt = text(prediction["predicted_at"]);
    if (fixtureId && predictedAt && !latestByFixture.has(fixtureId)) {
      latestByFixture.set(fixtureId, Date.parse(predictedAt));
    }
  }
  const refreshAfterMs = 2 * 60 * 60 * 1000;
  const fixturesToProcess = candidates
    .filter((fixture) => {
      const lastRun = latestByFixture.get(String(fixture["id"]));
      return lastRun === undefined || now.getTime() - lastRun >= refreshAfterMs;
    })
    .slice(0, MAX_FIXTURES_PER_RUN);

  let stored = 0;
  let skipped = 0;
  const errors: string[] = [];
  const extractionBudget = { used: 0 };
  for (const fixture of fixturesToProcess) {
    try {
      if (fixture["sport"] !== "soccer" || !text(fixture["home"]) || !text(fixture["away"])) {
        skipped += 1;
        continue;
      }
      const result = await processFixture(fixture, extractionBudget);
      if (result.stored) stored += 1;
      else skipped += 1;
    } catch (cause) {
      errors.push(
        `${String(fixture["id"])}: ${cause instanceof Error ? cause.message : "unknown_error"}`,
      );
    }
  }

  let evaluated = 0;
  try {
    evaluated = await evaluateCompletedPredictions();
  } catch (cause) {
    errors.push(`evaluation: ${cause instanceof Error ? cause.message : "unknown_error"}`);
  }
  const status = errors.length ? (stored || evaluated ? "partial" : "failed") : "succeeded";
  const metadata = {
    fixtures_scanned: candidates.length,
    fixture_count: fixturesToProcess.length,
    stored,
    skipped,
    evaluated_predictions: evaluated,
    errors: errors.length,
    research_extractions: extractionBudget.used,
    refresh_after_hours: refreshAfterMs / 3_600_000,
    lookahead_hours: LOOKAHEAD_HOURS,
    model_version: MATCH_MODEL_VERSION,
    source_policy: {
      results: "PFIE completed_matches only",
      standings: "PFIE league_standings, max age 7 days",
      research: "existing PUNT AI match write-ups only, max age 36 hours, verified source URLs",
      human_consensus: "public match-result picks from opted-in genuine members only; aggregated",
      puntpicks:
        "shared research signal with two or more verified source domains; max age 36 hours",
      synthetic_users: "excluded",
      chat_messages: "excluded",
      polymarket: "eligible prediction-market quotes only; separate from bookmaker odds",
    },
  };
  await finishRun(runId, status, metadata, errors);
  return { ok: errors.length === 0, runId, status, ...metadata, sampleErrors: errors.slice(0, 5) };
}
