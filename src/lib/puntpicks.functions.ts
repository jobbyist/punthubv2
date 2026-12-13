/**
 * PuntPicks server functions. PUNT AI drafts, the member reviews and locks. Credits are taken only when drafts are
 * delivered (puntpicks_deliver, one transaction, idempotent per draft), never for a failed run. Deep research is one
 * Parallel Task (core) call per fixture, cached and shared across members, claimed against the `parallel-picks`
 * budget family first. Parallel only ever receives fixture, team and competition data.
 */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hasActivePlayRestriction } from "@/lib/punt-ai.logic";
import { parseOdds } from "@/lib/picks";
import {
  PUNTPICKS_DEFAULTS,
  PUNTPICKS_FEATURE,
  PUNTPICKS_MODES,
  PUNTPICKS_RESEARCH_SCHEMA,
  PUNTPICKS_RESEARCH_TTL_MS,
  PUNTPICKS_SETTING_KEYS,
  PUNTPICKS_TIERS,
  allowedFixtureCount,
  buildDraft,
  draftableFixture,
  effectiveTier,
  parseResearch,
  puntPicksEligibility,
  puntPicksErrorKey,
  researchInput,
  seededShuffle,
  settingNumber,
  sourceDomainCount,
  type PuntPicksError,
  type PuntPicksTier,
  type ResearchSignal,
} from "@/lib/puntpicks";

type Ctx = { userId: string; supabase: SupabaseClient };
const PROVIDER = "parallel-task:core:picks";

async function admin(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

/** South African calendar day start, as an ISO instant. */
function sastDayStart(now = new Date()): string {
  const day = new Date(now.getTime() + 2 * 3_600_000).toISOString().slice(0, 10);
  return new Date(`${day}T00:00:00+02:00`).toISOString();
}

async function loadSettings(db: SupabaseClient) {
  const { data } = await db
    .from("app_settings")
    .select("key,value")
    .in("key", [...Object.values(PUNTPICKS_SETTING_KEYS), "punt_ai_enabled"]);
  const map = new Map((data ?? []).map((r) => [String(r.key), String(r.value)]));
  return {
    // PuntPicks is a PUNT AI feature: the Admin > PUNT AI off switch closes it too.
    enabled:
      map.get(PUNTPICKS_SETTING_KEYS.enabled) === "true" && map.get("punt_ai_enabled") === "true",
    maxPerRun: settingNumber(map.get(PUNTPICKS_SETTING_KEYS.maxFixturesPerRun), PUNTPICKS_DEFAULTS.maxFixturesPerRun, 20),
    dailyCap: settingNumber(map.get(PUNTPICKS_SETTING_KEYS.dailyFixturesPerMember), PUNTPICKS_DEFAULTS.dailyFixturesPerMember, 200),
    dailyDeep: settingNumber(map.get(PUNTPICKS_SETTING_KEYS.dailyDeepResearches), PUNTPICKS_DEFAULTS.dailyDeepResearches, 500),
  };
}

async function loadMember(db: SupabaseClient, supabase: SupabaseClient, userId: string, now: Date) {
  const [profile, restrictions, launched, isAdmin, balance, quickQuote, deepQuote, pro] = await Promise.all([
    db.from("profiles").select("is_banned, is_ai_participant, is_18_attested, posting_paused_until, suspended_until, account_type").eq("id", userId).maybeSingle(),
    db.from("responsible_play_restrictions").select("kind, ends_at").eq("user_id", userId).in("status", ["active", "reinstatement_requested"]),
    supabase.rpc("mvp_open"),
    supabase.rpc("is_admin"),
    db.rpc("credit_balance", { p_user: userId }),
    db.rpc("credit_quote", { p_user: userId, p_feature: PUNTPICKS_FEATURE.quick }),
    db.rpc("credit_quote", { p_user: userId, p_feature: PUNTPICKS_FEATURE.deep }),
    supabase.rpc("has_entitlement", { p_user: userId, p_entitlement: "pro" }),
  ]);
  const p = profile.data;
  const price = (q: { data: unknown }) => {
    const c = (q.data as { credits?: unknown } | null)?.credits;
    return typeof c === "number" && c > 0 ? c : null;
  };
  const settings = await loadSettings(db);
  const paused = Boolean(
    (p?.posting_paused_until && Date.parse(p.posting_paused_until) > now.getTime()) ||
      (p?.suspended_until && Date.parse(p.suspended_until) > now.getTime()),
  );
  const eligibility =
    !p || profile.error || restrictions.error
      ? ({ ok: false, code: "unavailable" } as const)
      : puntPicksEligibility({
          enabled: settings.enabled,
          isAdmin: isAdmin.data === true,
          banned: Boolean(p.is_banned),
          aiParticipant: Boolean(p.is_ai_participant),
          attested18: Boolean(p.is_18_attested),
          restricted: hasActivePlayRestriction(restrictions.data ?? [], now),
          paused,
          launched: launched.data === true,
        });
  return {
    eligibility,
    settings,
    isAdmin: isAdmin.data === true,
    pro: pro.data === true || p?.account_type === "pro",
    balance: typeof balance.data === "number" ? balance.data : 0,
    prices: { quick: price(quickQuote), deep: price(deepQuote) } as Record<PuntPicksTier, number | null>,
  };
}

export type PuntPicksStatus =
  | { state: "off" | "signed_out" | "blocked" }
  | {
      state: "ready";
      balance: number;
      pro: boolean;
      prices: Record<PuntPicksTier, number>;
      maxPerRun: number;
      leftToday: number;
    };

/** What the entry points need: whether to show at all, the price per fixture and what is left today. */
export const getPuntPicksStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PuntPicksStatus> => {
    try {
      const { userId, supabase } = context as unknown as Ctx;
      const db = await admin();
      const now = new Date();
      const m = await loadMember(db, supabase, userId, now);
      if (!m.eligibility.ok) {
        return { state: m.eligibility.code === "switched_off" ? "off" : "blocked" };
      }
      if (m.prices.quick === null || m.prices.deep === null) return { state: "off" };
      const used = await db
        .from("puntpicks_drafts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", sastDayStart(now))
        .neq("status", "pending");
      return {
        state: "ready",
        balance: m.balance,
        pro: m.pro,
        prices: { quick: m.prices.quick, deep: m.prices.deep },
        maxPerRun: m.settings.maxPerRun,
        leftToday: Math.max(0, m.settings.dailyCap - (used.count ?? 0)),
      };
    } catch {
      return { state: "off" };
    }
  });

/** Whether PuntPicks is switched on, for public pages (Tools, Roadmap, PUNT AI). Pages claim it only when it is. */
export const getPuntPicksPublic = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const settings = await loadSettings(await admin());
    return { enabled: settings.enabled };
  } catch {
    return { enabled: false };
  }
});

export type SlateFixture = {
  id: string;
  competition: string;
  home: string;
  away: string;
  kickoffAt: string;
};

/** Upcoming football fixtures the member can draft for: no pick of theirs yet, kick-off still ahead. */
export const listPuntPicksFixtures = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SlateFixture[]> => {
    const { userId } = context as unknown as Ctx;
    const db = await admin();
    const now = new Date();
    const { data } = await db
      .from("fixtures")
      .select("id, competition, home, away, kickoff_at, status, sport")
      .eq("sport", "soccer")
      .eq("status", "scheduled")
      .gte("kickoff_at", now.toISOString())
      .lt("kickoff_at", new Date(now.getTime() + 4 * 86_400_000).toISOString())
      .order("kickoff_at", { ascending: true })
      .limit(60);
    const rows = (data ?? []).filter((f) => draftableFixture(f as { kickoff_at: string; status: string; sport: string }, now));
    const picked = await db
      .from("predictions")
      .select("fixture_id")
      .eq("user_id", userId)
      .eq("market", "1X2")
      .in("fixture_id", rows.map((r) => String(r.id)));
    const taken = new Set((picked.data ?? []).map((r) => String(r.fixture_id)));
    return rows
      .filter((r) => !taken.has(String(r.id)))
      .map((r) => ({
        id: String(r.id),
        competition: String(r.competition),
        home: String(r.home),
        away: String(r.away),
        kickoffAt: String(r.kickoff_at),
      }));
  });

async function modelFor(db: SupabaseClient, f: { home: string; away: string; kickoffAt: string }) {
  const { quotedList } = await import("@/lib/match/form");
  const { matchModel } = await import("@/lib/match/model");
  const list = quotedList([f.home, f.away]);
  const { data } = await db
    .from("completed_matches")
    .select("id, competition, home, away, kickoff_at, home_score, away_score")
    .or(`home.in.(${list}),away.in.(${list})`)
    .order("kickoff_at", { ascending: false })
    .limit(60);
  return matchModel(
    (data ?? []) as Parameters<typeof matchModel>[0],
    f.home,
    f.away,
    f.kickoffAt,
  );
}

async function cachedResearch(db: SupabaseClient, fixtureId: string, kickoffAt: string, now: Date): Promise<ResearchSignal | null> {
  const { data } = await db
    .from("puntpicks_research")
    .select("lean, strength, summary, sources, researched_at")
    .eq("fixture_id", fixtureId)
    .maybeSingle();
  if (!data) return null;
  const fresh =
    now.getTime() - Date.parse(String(data.researched_at)) < PUNTPICKS_RESEARCH_TTL_MS &&
    now.getTime() < Date.parse(kickoffAt);
  if (!fresh) return null;
  return parseResearch(
    { lean: data.lean, strength: data.strength, summary: data.summary },
    (data.sources ?? []) as ResearchSignal["sources"],
  );
}

/** One fresh Task (core) run for a fixture, claimed against the parallel-picks family first. Null when unavailable. */
async function freshResearch(
  db: SupabaseClient,
  f: { id: string; home: string; away: string; competition: string; kickoffAt: string },
  dailyDeepCap: number,
  now: Date,
  state: { used: number; claim: Awaited<ReturnType<typeof makeClaim>> | null },
): Promise<ResearchSignal | null> {
  const key = process.env["PARALLEL_API_KEY"]?.trim();
  if (!key) return null;
  if (state.used >= dailyDeepCap) return null;
  state.claim ??= await makeClaim();
  // The daily and monthly caps and the family ceiling are enforced atomically in the database by the claim
  // (api_quota_limits + api_budget_claim_context); state.used is only an early, per-request stop.
  const granted = await state.claim(PROVIDER);
  if (!granted.granted) return null;
  state.used += 1;
  try {
    const { createParallelTask } = await import("@/lib/parallel/task");
    const result = await createParallelTask(key).run<Record<string, unknown>>({
      input: researchInput({ home: f.home, away: f.away, competition: f.competition, kickoff_at: f.kickoffAt }),
      processor: "core",
      outputSchema: PUNTPICKS_RESEARCH_SCHEMA as unknown as Record<string, unknown>,
      waitSeconds: 120,
      metadata: { feature: "puntpicks" },
    });
    const sources: ResearchSignal["sources"] = [];
    const seen = new Set<string>();
    for (const b of result.basis)
      for (const c of b.citations) {
        if (!c.url || seen.has(c.url)) continue;
        seen.add(c.url);
        let domain = "";
        try {
          domain = new URL(c.url).hostname.replace(/^www\./, "");
        } catch {
          continue;
        }
        sources.push({ title: c.title ?? domain, url: c.url, domain });
      }
    const signal = parseResearch(result.content, sources);
    await state.claim.recordResult(granted.attemptId, "succeeded");
    // Only research with a summary and two or more source domains is kept and shared.
    if (!signal.summary || sourceDomainCount(signal.sources) < 2) return null;
    await db.from("puntpicks_research").upsert(
      {
        fixture_id: f.id,
        lean: signal.lean,
        strength: signal.strength,
        summary: signal.summary,
        sources: signal.sources,
        model: "parallel-task-core",
        researched_at: now.toISOString(),
      },
      { onConflict: "fixture_id" },
    );
    return signal;
  } catch (error) {
    console.error("PuntPicks research failed", error);
    await state.claim.recordResult(granted.attemptId, "failed", "provider_error");
    return null;
  }
}

async function makeClaim() {
  const { createQuotaClaim } = await import("@/lib/quota.server");
  return createQuotaClaim("puntpicks:deep");
}

export type PuntPicksRunResult =
  | { ok: true; runId: string; drafted: number; downgraded: number; charged: number; balance: number }
  | { ok: false; code: PuntPicksError };

/**
 * Drafts picks. The price was shown before this call (getPuntPicksStatus). Drafts are stored invisible, then
 * puntpicks_deliver takes the credits and opens them in one transaction: no delivery, no charge.
 */
export const runPuntPicks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        mode: z.enum(PUNTPICKS_MODES),
        tier: z.enum(PUNTPICKS_TIERS),
        fixtureIds: z.array(z.string().uuid()).max(20).default([]),
        count: z.number().int().min(1).max(20).default(5),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<PuntPicksRunResult> => {
    const { userId, supabase } = context as unknown as Ctx;
    const db = await admin();
    const now = new Date();
    const m = await loadMember(db, supabase, userId, now);
    if (!m.eligibility.ok) return { ok: false, code: m.eligibility.code };
    const tier = effectiveTier(data.mode, data.tier);
    const unit = m.prices[tier];
    if (unit === null) return { ok: false, code: "unavailable" };

    const used = await db
      .from("puntpicks_drafts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", sastDayStart(now))
      .neq("status", "pending");
    if (used.error) return { ok: false, code: "unavailable" };
    const requested = data.mode === "selected" ? data.fixtureIds.length : data.mode === "top5" ? 5 : data.count;
    const allowed = allowedFixtureCount({
      requested,
      maxPerRun: m.settings.maxPerRun,
      usedToday: used.count ?? 0,
      dailyCap: m.settings.dailyCap,
    });
    if (allowed === 0) return { ok: false, code: "daily_limit" };

    // Candidate fixtures: pre-kick-off football the member has not picked yet.
    let query = db
      .from("fixtures")
      .select("id, competition, home, away, kickoff_at, status, sport")
      .eq("sport", "soccer")
      .eq("status", "scheduled")
      .gte("kickoff_at", now.toISOString())
      .order("kickoff_at", { ascending: true });
    query =
      data.mode === "selected"
        ? query.in("id", data.fixtureIds)
        : query
            .lt("kickoff_at", new Date(now.getTime() + (data.mode === "top5" ? 30 : 96) * 3_600_000).toISOString())
            .limit(60);
    const { data: rows, error } = await query;
    if (error) return { ok: false, code: "unavailable" };
    const open = (rows ?? []).filter((f) => draftableFixture(f as { kickoff_at: string; status: string; sport: string }, now));
    const picked = await db
      .from("predictions")
      .select("fixture_id")
      .eq("user_id", userId)
      .eq("market", "1X2")
      .in("fixture_id", open.map((r) => String(r.id)));
    const taken = new Set((picked.data ?? []).map((r) => String(r.fixture_id)));
    const candidates = open
      .filter((r) => !taken.has(String(r.id)))
      .map((r) => ({
        id: String(r.id),
        competition: String(r.competition),
        home: String(r.home),
        away: String(r.away),
        kickoffAt: String(r.kickoff_at),
      }));
    if (candidates.length === 0) return { ok: false, code: "no_fixtures" };

    // Scoring each candidate costs database reads only. Top 5 ranks by how strongly recorded results point one way.
    const scored = await Promise.all(
      candidates.map(async (f) => ({ f, model: await modelFor(db, f) })),
    );
    const ordered =
      data.mode === "surprise"
        ? seededShuffle(scored, Math.floor(now.getTime() / 60_000))
        : data.mode === "top5"
          ? [...scored].sort((a, b) => (b.model?.confidence ?? -1) - (a.model?.confidence ?? -1))
          : scored;
    const chosen = ordered.slice(0, allowed);

    // The price is known before anything runs; stop here when the balance cannot cover it.
    const worst = unit * chosen.length;
    if (!m.isAdmin && !m.pro && m.balance < worst) return { ok: false, code: "insufficient_credits" };

    const { data: run, error: runError } = await db
      .from("puntpicks_runs")
      .insert({ user_id: userId, mode: data.mode, tier, fixtures_requested: chosen.length })
      .select("id")
      .single();
    if (runError || !run) return { ok: false, code: "unavailable" };
    const runId = String(run.id);

    const dayDeep = await db
      .from("puntpicks_research")
      .select("fixture_id", { count: "exact", head: true })
      .gte("researched_at", sastDayStart(now));
    const deepState = { used: dayDeep.count ?? 0, claim: null as Awaited<ReturnType<typeof makeClaim>> | null };
    let downgraded = 0;
    const draftRows: Record<string, unknown>[] = [];
    for (const { f, model } of chosen) {
      let research = await cachedResearch(db, f.id, f.kickoffAt, now);
      let draftTier: PuntPicksTier = tier;
      if (tier === "deep" && !research) {
        research = await freshResearch(db, f, m.settings.dailyDeep, now, deepState);
        // No fresh research (budget, cap or provider): charged at the Quick price, and the member is told.
        if (!research) {
          draftTier = "quick";
          downgraded += 1;
        }
      }
      const draft = buildDraft({ tier: draftTier, model, research });
      if (!draft) continue;
      draftRows.push({
        run_id: runId,
        user_id: userId,
        fixture_id: f.id,
        tier: draftTier,
        selection: draft.selection,
        confidence: draft.confidence,
        reasoning_code: draft.reasoningCode,
        facts: draft.facts,
        summary: draft.summary,
        sources: draft.sources,
        status: "pending",
      });
    }
    if (draftRows.length === 0) {
      await db.from("puntpicks_runs").update({ status: "failed" }).eq("id", runId);
      return { ok: false, code: "no_drafts" };
    }
    const inserted = await db.from("puntpicks_drafts").insert(draftRows);
    if (inserted.error) {
      await db.from("puntpicks_runs").update({ status: "failed" }).eq("id", runId);
      return { ok: false, code: "unavailable" };
    }
    // Charge on delivery, as the member: the wallet check runs in the database and is idempotent per draft.
    const { data: paid, error: payError } = await supabase.rpc("puntpicks_deliver", { p_run: runId });
    if (payError || !paid) {
      await db.from("puntpicks_runs").update({ status: "failed" }).eq("id", runId);
      return { ok: false, code: puntPicksErrorKey(payError?.message) };
    }
    const receipt = paid as { charged?: number; balance?: number; drafts?: number };
    return {
      ok: true,
      runId,
      drafted: Number(receipt.drafts ?? draftRows.length),
      downgraded,
      charged: Number(receipt.charged ?? 0),
      balance: Number(receipt.balance ?? m.balance),
    };
  });

export type PuntPicksDraft = {
  id: string;
  tier: PuntPicksTier;
  selection: "home" | "draw" | "away";
  confidence: number;
  reasoningCode: string;
  facts: Record<string, number | string>;
  summary: string | null;
  sources: { title: string; url: string; domain?: string }[];
  status: "ready" | "locked" | "skipped";
  fixture: { id: string; competition: string; home: string; away: string; kickoffAt: string; open: boolean };
};

/** The drafts of one run, for the review screen. */
export const getPuntPicksRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ runId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<{ drafts: PuntPicksDraft[] }> => {
    const { userId } = context as unknown as Ctx;
    const db = await admin();
    const { data: ownRun } = await db.from("puntpicks_runs").select("id").eq("id", data.runId).eq("user_id", userId).maybeSingle();
    if (!ownRun) return { drafts: [] };
    const { data: rows } = await db
      .from("puntpicks_drafts")
      .select("id, tier, selection, confidence, reasoning_code, facts, summary, sources, status, fixture_id, created_at")
      .eq("run_id", data.runId)
      .eq("user_id", userId)
      .neq("status", "pending")
      .order("created_at", { ascending: true });
    const ids = (rows ?? []).map((r) => String(r.fixture_id));
    const { data: fixtures } = await db
      .from("fixtures")
      .select("id, competition, home, away, kickoff_at, status")
      .in("id", ids);
    const byId = new Map((fixtures ?? []).map((f) => [String(f.id), f]));
    const now = Date.now();
    return {
      drafts: (rows ?? []).flatMap((r) => {
        const f = byId.get(String(r.fixture_id));
        if (!f) return [];
        return [
          {
            id: String(r.id),
            tier: r.tier as PuntPicksTier,
            selection: r.selection as "home" | "draw" | "away",
            confidence: Number(r.confidence),
            reasoningCode: String(r.reasoning_code),
            facts: (r.facts ?? {}) as Record<string, number | string>,
            summary: (r.summary as string | null) ?? null,
            sources: (r.sources ?? []) as PuntPicksDraft["sources"],
            status: r.status as PuntPicksDraft["status"],
            fixture: {
              id: String(f.id),
              competition: String(f.competition),
              home: String(f.home),
              away: String(f.away),
              kickoffAt: String(f.kickoff_at),
              open: f.status === "scheduled" && Date.parse(String(f.kickoff_at)) > now,
            },
          },
        ];
      }),
    };
  });

/**
 * Locks one draft through the normal pick path (create_prediction, called as the member): same validation, same
 * kick-off cut-off, same hash-chained pick log. The member supplies their own odds. Puntr never places a bet.
 */
export const lockPuntPick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z.object({ draftId: z.string().uuid(), odds: z.string().max(10) }).parse(input),
  )
  .handler(async ({ data, context }): Promise<{ ok: true; predictionId: string } | { ok: false; code: PuntPicksError }> => {
    const { userId, supabase } = context as unknown as Ctx;
    const odds = parseOdds(data.odds);
    if (odds === null) return { ok: false, code: "bad_odds" };
    const db = await admin();
    const { data: draft } = await db
      .from("puntpicks_drafts")
      .select("id, fixture_id, selection, confidence, status")
      .eq("id", data.draftId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!draft || draft.status !== "ready") return { ok: false, code: "not_available" };
    const { data: row, error } = await supabase.rpc("create_prediction", {
      p_fixture_id: String(draft.fixture_id),
      p_market: "1X2",
      p_selection: String(draft.selection),
      p_line: null,
      p_odds: odds,
      p_confidence: Number(draft.confidence),
      p_reasoning: null,
    });
    if (error || !row) return { ok: false, code: puntPicksErrorKey(error?.message) };
    const predictionId = String((row as { id?: string }).id ?? "");
    const marked = await db
      .from("puntpicks_drafts")
      .update({ status: "locked", prediction_id: predictionId || null })
      .eq("id", data.draftId)
      .eq("user_id", userId);
    if (marked.error) console.error("PuntPicks: pick locked but draft not marked", data.draftId);
    return { ok: true, predictionId };
  });

export const skipPuntPick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ draftId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { userId } = context as unknown as Ctx;
    const db = await admin();
    const { error } = await db
      .from("puntpicks_drafts")
      .update({ status: "skipped" })
      .eq("id", data.draftId)
      .eq("user_id", userId)
      .eq("status", "ready");
    return { ok: !error };
  });

/** Which of these picks began as a PuntPicks draft (for the small "PuntPicks" tag). Ids only. */
// Intentionally public (no auth): pick cards are public, and this returns only which of the given prediction ids are
// PuntPicks-assisted (a tag). It exposes no member, draft or reasoning data.
export const getPuntPicksAssisted = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ predictionIds: z.array(z.string().uuid()).max(200) }).parse(input))
  .handler(async ({ data }): Promise<string[]> => {
    if (data.predictionIds.length === 0) return [];
    const db = await admin();
    const { data: ids } = await db.rpc("puntpicks_assisted", { p_prediction_ids: data.predictionIds });
    return Array.isArray(ids) ? ids.map(String) : [];
  });

/** Admin: switch, caps and spend. */
export const getPuntPicksAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data: allowed } = await supabase.rpc("is_admin");
    if (allowed !== true) throw new Error("forbidden");
    const db = await admin();
    const settings = await loadSettings(db);
    const month = `${new Date().toISOString().slice(0, 7)}-01T00:00:00Z`;
    const [budget, spent, runs, drafts, locked, researches] = await Promise.all([
      db.from("api_budgets").select("monthly_usd").eq("family", "parallel-picks").maybeSingle(),
      db.rpc("api_family_spend_usd", { p_family: "parallel-picks" }),
      db.from("puntpicks_runs").select("id", { count: "exact", head: true }).eq("status", "delivered").gte("created_at", month),
      db.from("puntpicks_drafts").select("id", { count: "exact", head: true }).neq("status", "pending").gte("created_at", month),
      db.from("puntpicks_drafts").select("id", { count: "exact", head: true }).eq("status", "locked").gte("created_at", month),
      db.from("puntpicks_research").select("fixture_id", { count: "exact", head: true }).gte("researched_at", month),
    ]);
    return {
      settings,
      ceilingUsd: Number(budget.data?.monthly_usd ?? 0),
      spentUsd: Number(spent.data ?? 0),
      runs: runs.count ?? 0,
      drafts: drafts.count ?? 0,
      locked: locked.count ?? 0,
      researches: researches.count ?? 0,
    };
  });

export const setPuntPicksAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        enabled: z.boolean(),
        maxPerRun: z.number().int().min(1).max(20),
        dailyCap: z.number().int().min(1).max(200),
        dailyDeep: z.number().int().min(0).max(500),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data: allowed } = await supabase.rpc("is_admin");
    if (allowed !== true) throw new Error("forbidden");
    const db = await admin();
    const rows = [
      { key: PUNTPICKS_SETTING_KEYS.enabled, value: String(data.enabled) },
      { key: PUNTPICKS_SETTING_KEYS.maxFixturesPerRun, value: String(data.maxPerRun) },
      { key: PUNTPICKS_SETTING_KEYS.dailyFixturesPerMember, value: String(data.dailyCap) },
      { key: PUNTPICKS_SETTING_KEYS.dailyDeepResearches, value: String(data.dailyDeep) },
    ];
    const { error } = await db.from("app_settings").upsert(rows, { onConflict: "key" });
    if (error) throw new Error("could_not_save");
    return { ok: true };
  });
