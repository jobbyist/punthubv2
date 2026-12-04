/** PUNT AI member controls and admin overview. Service-role reads stay on the server. */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  hasActivePlayRestriction,
  PUNT_AI_CHAT_NOTICE_VERSION,
  PUNT_AI_DAILY_CEILING_USD,
  PUNT_AI_MONTHLY_CEILING_USD,
  scrubPuntAiMessage,
} from "./punt-ai.logic";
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
        supabase.rpc("credit_balance", { p_user: userId }),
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

    return {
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
      .update({ rating: data.rating })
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
      await db.from("punt_ai_events").insert({ user_id: userId, kind: "history_deleted" });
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
        .select("kind, score, comment, created_at")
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
