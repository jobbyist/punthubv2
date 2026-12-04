/** PUNT AI member controls and admin overview. Service-role reads stay on the server. */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  hasActivePlayRestriction,
  PUNT_AI_CHAT_NOTICE_VERSION,
  PUNT_AI_DAILY_CEILING_USD,
  PUNT_AI_DOWN_REASONS,
  PUNT_AI_GUIDANCE_KEY,
  PUNT_AI_GUIDANCE_MAX,
  PUNT_AI_MONTHLY_CEILING_USD,
  scrubPuntAiMessage,
  quotedCost,
} from "./punt-ai.logic";
import { PUNT_AI_ACTIONS, proWouldCostLess } from "./punt-ai-actions";
import { buildPuntAiPrompts, type PromptFixture } from "./punt-ai-prompts";

type Ctx = { userId: string; supabase: SupabaseClient };

async function admin(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

async function switchedOn(db: SupabaseClient): Promise<boolean> {
  const { data } = await db
    .from("app_settings")
    .select("value")
    .eq("key", "punt_ai_enabled")
    .maybeSingle();
  return data?.value === "true";
}

export const getPuntAiStatus = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return { enabled: await switchedOn(await admin()) };
  } catch {
    return { enabled: false };
  }
});

/** Everything the chat needs when it opens: the data notice, the plan and this member's prompt cards. */
export const getPuntAiHome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId, supabase } = context as unknown as Ctx;
    const db = await admin();
    const now = new Date();
    const [consent, unlimited, pro, balance, profile, restrictions, follows, upcoming, mine] =
      await Promise.all([
        db
          .from("consent_records")
          .select("granted, notice_version")
          .eq("user_id", userId)
          .eq("purpose", "punt_ai_chat")
          .order("seq", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase.rpc("has_entitlement", { p_user: userId, p_entitlement: "unlimited_ai" }),
        supabase.rpc("has_entitlement", { p_user: userId, p_entitlement: "pro" }),
        // credit_balance is service-role only; the member id comes from the verified session.
        db.rpc("credit_balance", { p_user: userId }),
        db
          .from("profiles")
          .select("account_type, posting_paused_until")
          .eq("id", userId)
          .maybeSingle(),
        db
          .from("responsible_play_restrictions")
          .select("kind, ends_at")
          .eq("user_id", userId)
          .in("status", ["active", "reinstatement_requested"]),
        db
          .from("team_follows")
          .select("team_name")
          .eq("user_id", userId)
          .eq("sport", "soccer")
          .order("created_at", { ascending: true })
          .limit(10),
        db
          .from("fixtures")
          .select("id, home, away, competition, kickoff_at")
          .eq("sport", "soccer")
          .eq("status", "scheduled")
          .gte("kickoff_at", now.toISOString())
          .lt("kickoff_at", new Date(now.getTime() + 14 * 86_400_000).toISOString())
          .order("kickoff_at", { ascending: true })
          .limit(400),
        db
          .from("predictions")
          .select("id, fixture_id, market")
          .eq("user_id", userId)
          .order("seq", { ascending: false })
          .limit(300),
      ]);

    // An unreadable wallet is an error, never an empty one.
    if (balance.error) throw new Error("Could not read the credit balance");

    const picks = (mine.data ?? []) as { id: string; fixture_id: string; market: string }[];
    const fixtures: PromptFixture[] = (upcoming.data ?? []).map((f) => ({
      id: String(f.id),
      home: String(f.home),
      away: String(f.away),
      competition: String(f.competition),
      kickoffAt: String(f.kickoff_at),
    }));
    const upcomingIds = fixtures.map((f) => f.id);
    const [results, crowd] = await Promise.all([
      picks.length
        ? db
            .from("prediction_results")
            .select("prediction_id, result, units, settled_at")
            .in(
              "prediction_id",
              picks.map((p) => p.id),
            )
        : Promise.resolve({ data: [] }),
      upcomingIds.length
        ? db
            .from("predictions")
            .select("fixture_id")
            .in("fixture_id", upcomingIds.slice(0, 150))
            .limit(2000)
        : Promise.resolve({ data: [] }),
    ]);
    const marketOf = new Map(picks.map((p) => [p.id, p.market]));
    const settled = (results.data ?? []).map((r) => ({
      market: marketOf.get(String(r.prediction_id)) ?? "",
      result: String(r.result),
      units: Number(r.units ?? 0),
      settledAt: String(r.settled_at),
    }));
    const mineIds = new Set(picks.map((p) => p.fixture_id));
    const counts = new Map<string, number>();
    for (const row of crowd.data ?? [])
      counts.set(String(row.fixture_id), (counts.get(String(row.fixture_id)) ?? 0) + 1);
    const popular = fixtures
      .filter((f) => counts.has(f.id))
      .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));

    const paused =
      profile.data?.posting_paused_until &&
      Date.parse(profile.data.posting_paused_until) > now.getTime();
    const restricted =
      Boolean(restrictions.error) ||
      Boolean(paused) ||
      hasActivePlayRestriction(restrictions.data ?? [], now);

    // Paid credits spent on PUNT AI in 30 days; a founder's 30 free monthly credits are left out.
    const [recent, founder] = await Promise.all([
      db
        .from("punt_ai_usage")
        .select("credits_charged")
        .eq("user_id", userId)
        .eq("status", "completed")
        .gte("created_at", new Date(now.getTime() - 30 * 86_400_000).toISOString())
        .limit(2000),
      db.from("profiles").select("founding_number").eq("id", userId).maybeSingle(),
    ]);
    const spent = (recent.data ?? []).reduce((sum, r) => sum + Number(r.credits_charged ?? 0), 0);
    const paidSpent = spent - (founder.data?.founding_number ? 30 : 0);

    const liveQuote = await db.rpc("credit_quote", { p_user: userId, p_feature: "punt_ai_live" });

    const sponsorSwitch = await db
      .from("app_settings")
      .select("value")
      .eq("key", "punt_ai_sponsors_enabled")
      .maybeSingle();

    return {
      cost: quotedCost(liveQuote.data),
      sponsors: sponsorSwitch.data?.value === "true",
      quiet: restricted,
      pickedFixtureIds: [...mineIds],
      proCheaper: proWouldCostLess(paidSpent),
      noticeAccepted:
        consent.data?.granted === true &&
        consent.data.notice_version === PUNT_AI_CHAT_NOTICE_VERSION,
      plan:
        unlimited.data === true
          ? ("unlimited" as const)
          : pro.data === true || profile.data?.account_type === "pro"
            ? ("pro" as const)
            : ("credits" as const),
      balance: typeof balance.data === "number" ? balance.data : 0,
      prompts: restricted
        ? []
        : buildPuntAiPrompts({
            teams: (follows.data ?? []).map((t) => String(t.team_name)),
            fixtures,
            openPicks: fixtures.filter((f) => mineIds.has(f.id)),
            settled,
            popular,
            now,
          }),
    };
  });

/** Records that the member has read how PUNT AI data is stored and used, before their first question. */
export const acceptPuntAiNotice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context as unknown as Ctx;
    const { error } = await (await admin()).from("consent_records").insert({
      user_id: userId,
      purpose: "punt_ai_chat",
      granted: true,
      notice_version: PUNT_AI_CHAT_NOTICE_VERSION,
      source: "account",
    });
    return { ok: !error };
  });

export const trackPuntAiInsight = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context as unknown as Ctx;
    await (await admin()).from("punt_ai_events").insert({ user_id: userId, kind: "insight_view" });
    return { ok: true };
  });

export const ratePuntAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({ usageId: z.string().uuid(), rating: z.union([z.literal(1), z.literal(-1)]) })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const { error } = await (
      await admin()
    )
      .from("punt_ai_usage")
      .update(
        data.rating === 1
          ? { rating: 1, rating_reason: null, rating_comment: null }
          : { rating: -1 },
      )
      .eq("id", data.usageId)
      .eq("user_id", userId);
    return { ok: !error };
  });

export const submitPuntAiRatingDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        usageId: z.string().uuid(),
        reason: z.enum(PUNT_AI_DOWN_REASONS),
        comment: z.string().trim().max(500).default(""),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const { error } = await (
      await admin()
    )
      .from("punt_ai_usage")
      .update({
        rating: -1,
        rating_reason: data.reason,
        rating_comment: data.comment ? scrubPuntAiMessage(data.comment) : null,
      })
      .eq("id", data.usageId)
      .eq("user_id", userId);
    return { ok: !error };
  });

export const submitPuntAiFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        score: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        comment: z.string().trim().max(500).default(""),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const db = await admin();
    const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
    const { count } = await db
      .from("punt_ai_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("kind", "feedback")
      .gte("created_at", dayAgo);
    if ((count ?? 0) >= 5) return { ok: true };
    const { error } = await db.from("punt_ai_events").insert({
      user_id: userId,
      kind: "feedback",
      score: data.score,
      comment: data.comment ? scrubPuntAiMessage(data.comment) : null,
    });
    return { ok: !error };
  });

/** Deletes the server copies; the browser copy is cleared by the caller. */
export const deletePuntAiHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context as unknown as Ctx;
    const db = await admin();
    const { error } = await db.from("punt_ai_messages").delete().eq("user_id", userId);
    // Written feedback goes with the chats; the score stays as an anonymous-in-use rating.
    if (!error) await db.from("punt_ai_events").update({ comment: null }).eq("user_id", userId);
    if (!error)
      await db.from("punt_ai_usage").update({ rating_comment: null }).eq("user_id", userId);
    if (!error)
      await db.from("punt_ai_events").insert({ user_id: userId, kind: "history_deleted" });
    return { ok: !error };
  });

/** Counts an action shown or pressed under an answer. No member, question or match is recorded. */
export const trackPuntAiAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({ action: z.enum(PUNT_AI_ACTIONS), kind: z.enum(["cta_shown", "cta_click"]) })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { error } = await (
      await admin()
    )
      .from("punt_ai_events")
      .insert({ user_id: null, kind: data.kind, action: data.action });
    return { ok: !error };
  });

export const trackPuntAiUpgradeClick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context as unknown as Ctx;
    await (await admin()).from("punt_ai_events").insert({ user_id: userId, kind: "upgrade_click" });
    return { ok: true };
  });

export const adminPuntAiOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data: allowed } = await supabase.rpc("is_admin");
    if (allowed !== true) return null;
    const db = await admin();
    const month = new Date().toISOString().slice(0, 7);
    const since = `${month}-01T00:00:00Z`;
    const [usage, events, spend, stored] = await Promise.all([
      db
        .from("punt_ai_usage")
        .select("user_id, status, credits_charged, rating, latency_ms")
        .gte("created_at", since)
        .limit(10000),
      db
        .from("punt_ai_events")
        .select("kind, score, comment, action, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(10000),
      db
        .from("api_call_events")
        .select("estimated_cost_usd")
        .like("feature", "punt-ai:%")
        .gte("claimed_at", since)
        .limit(10000),
      db.from("punt_ai_messages").select("id", { count: "exact", head: true }),
    ]);
    const rows = usage.data ?? [];
    const done = rows.filter((r) => r.status === "completed");
    const count = (kind: string) => (events.data ?? []).filter((e) => e.kind === kind).length;
    return {
      enabled: await switchedOn(db),
      sponsors:
        (
          await db
            .from("app_settings")
            .select("value")
            .eq("key", "punt_ai_sponsors_enabled")
            .maybeSingle()
        ).data?.value === "true",
      questions: rows.length,
      members: new Set(rows.map((r) => r.user_id)).size,
      completed: done.length,
      failed: rows.filter((r) => r.status === "failed").length,
      credits: done.reduce((sum, r) => sum + Number(r.credits_charged ?? 0), 0),
      up: rows.filter((r) => r.rating === 1).length,
      down: rows.filter((r) => r.rating === -1).length,
      averageMs: done.length
        ? Math.round(done.reduce((sum, r) => sum + Number(r.latency_ms ?? 0), 0) / done.length)
        : 0,
      spendUsd: (spend.data ?? []).reduce((sum, r) => sum + Number(r.estimated_cost_usd ?? 0), 0),
      monthlyCeilingUsd: PUNT_AI_MONTHLY_CEILING_USD,
      dailyCeilingUsd: PUNT_AI_DAILY_CEILING_USD,
      upgradeShown: count("upgrade_shown"),
      upgradeClicks: count("upgrade_click"),
      harmResponses: count("harm_response"),
      historyDeletions: count("history_deleted"),
      insightViews: count("insight_view"),
      storedChats: stored.count ?? 0,
      feedback: [3, 2, 1].map(
        (score) =>
          (events.data ?? []).filter((e) => e.kind === "feedback" && e.score === score).length,
      ),
      actions: PUNT_AI_ACTIONS.map((action) => {
        const of = (kind: string) =>
          (events.data ?? []).filter((e) => e.kind === kind && e.action === action).length;
        return { action, shown: of("cta_shown"), clicks: of("cta_click") };
      }),
      comments: (events.data ?? [])
        .filter((e) => e.kind === "feedback" && e.comment)
        .slice(0, 8)
        .map((e) => ({ score: Number(e.score), comment: String(e.comment) })),
    };
  });

export const adminSetPuntAiEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { data: allowed } = await supabase.rpc("is_admin");
    if (allowed !== true) return { ok: false };
    const { error } = await (await admin()).from("app_settings").upsert({
      key: "punt_ai_enabled",
      value: String(data.enabled),
      updated_at: new Date().toISOString(),
      updated_by: userId,
    });
    return { ok: !error };
  });

export const adminSetPuntAiSponsors = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { data: allowed } = await supabase.rpc("is_admin");
    if (allowed !== true) return { ok: false };
    const { error } = await (await admin()).from("app_settings").upsert({
      key: "punt_ai_sponsors_enabled",
      value: String(data.enabled),
      updated_at: new Date().toISOString(),
      updated_by: userId,
    });
    return { ok: !error };
  });

const TASK_CATEGORY = "PUNT AI updates";
const TASK_CATEGORIES = [TASK_CATEGORY, "PFIE / PUNT AI"];
const TASK_STATUSES = ["planned", "in_progress", "blocked", "completed", "cancelled"] as const;

async function requireAdmin(context: unknown): Promise<{ db: SupabaseClient; userId: string }> {
  const { supabase, userId } = context as Ctx;
  const { data: allowed } = await supabase.rpc("is_admin");
  if (allowed !== true) throw new Error("Admins only.");
  return { db: await admin(), userId };
}

/** PUNT AI backlog (shared with Platform Updates), the answers members marked down, and the answer guidance. */
export const adminPuntAiImprovements = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await requireAdmin(context);
    const [tasks, down, guidance] = await Promise.all([
      db
        .from("platform_implementation_tasks")
        .select("id, title, description, status, priority, created_at")
        .in("category", TASK_CATEGORIES)
        .order("created_at", { ascending: false })
        .limit(100),
      db
        .from("punt_ai_usage")
        .select("id, rating_reason, rating_comment, created_at")
        .eq("rating", -1)
        .order("created_at", { ascending: false })
        .limit(20),
      db.from("app_settings").select("value").eq("key", PUNT_AI_GUIDANCE_KEY).maybeSingle(),
    ]);
    const ids = (down.data ?? []).map((r) => String(r.id));
    const chats = ids.length
      ? await db.from("punt_ai_messages").select("usage_id, question, answer").in("usage_id", ids)
      : { data: [] };
    const byUsage = new Map((chats.data ?? []).map((m) => [String(m.usage_id), m]));
    return {
      guidance: String(guidance.data?.value ?? ""),
      tasks: (tasks.data ?? []).map((t) => ({
        id: String(t.id),
        title: String(t.title),
        description: String(t.description ?? ""),
        status: String(t.status),
        priority: String(t.priority),
      })),
      markedDown: (down.data ?? []).map((r) => ({
        id: String(r.id),
        reason: r.rating_reason ? String(r.rating_reason) : null,
        comment: r.rating_comment ? String(r.rating_comment) : null,
        question: String(byUsage.get(String(r.id))?.question ?? ""),
        answer: String(byUsage.get(String(r.id))?.answer ?? "").slice(0, 600),
      })),
    };
  });

export const adminAddPuntAiTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        title: z.string().trim().min(3).max(180),
        description: z.string().trim().max(5000).default(""),
        priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { db, userId } = await requireAdmin(context);
    const { error } = await db.from("platform_implementation_tasks").insert({
      ...data,
      category: TASK_CATEGORY,
      status: "planned",
      created_by: userId,
      updated_by: userId,
    });
    return { ok: !error };
  });

export const adminSetPuntAiTaskStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z.object({ id: z.string().uuid(), status: z.enum(TASK_STATUSES) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { db, userId } = await requireAdmin(context);
    const done = data.status === "completed";
    const { error } = await db
      .from("platform_implementation_tasks")
      .update({
        status: data.status,
        ...(done ? { progress: 100 } : {}),
        completed_at: done ? new Date().toISOString() : null,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id)
      .in("category", TASK_CATEGORIES);
    return { ok: !error };
  });

export const adminSavePuntAiGuidance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z.object({ guidance: z.string().trim().max(PUNT_AI_GUIDANCE_MAX) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { db, userId } = await requireAdmin(context);
    const { error } = await db.from("app_settings").upsert({
      key: PUNT_AI_GUIDANCE_KEY,
      value: data.guidance,
      updated_at: new Date().toISOString(),
      updated_by: userId,
    });
    return { ok: !error };
  });
