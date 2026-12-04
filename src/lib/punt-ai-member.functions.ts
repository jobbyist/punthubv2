/** PUNT AI member controls and admin overview. Service-role reads stay on the server. */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PUNT_AI_DAILY_CEILING_USD, PUNT_AI_MONTHLY_CEILING_USD } from "./punt-ai.logic";

export const PUNT_AI_CHAT_NOTICE_VERSION = "2026-12-04-punt-ai-v1";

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

export const getPuntAiChatOptIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context as unknown as Ctx;
    const { data } = await (
      await admin()
    )
      .from("consent_records")
      .select("granted")
      .eq("user_id", userId)
      .eq("purpose", "punt_ai_chat")
      .order("seq", { ascending: false })
      .limit(1)
      .maybeSingle();
    return { granted: data?.granted === true };
  });

export const setPuntAiChatOptIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ granted: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const { error } = await (await admin()).from("consent_records").insert({
      user_id: userId,
      purpose: "punt_ai_chat",
      granted: data.granted,
      notice_version: PUNT_AI_CHAT_NOTICE_VERSION,
      source: "account",
    });
    return { ok: !error };
  });

export const ratePuntAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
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

/** Deletes the server copies; the browser copy is cleared by the caller. */
export const deletePuntAiHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context as unknown as Ctx;
    const db = await admin();
    const { error } = await db.from("punt_ai_messages").delete().eq("user_id", userId);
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
      db.from("punt_ai_events").select("kind").gte("created_at", since).limit(10000),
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
      storedChats: stored.count ?? 0,
    };
  });

export const adminSetPuntAiEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ enabled: z.boolean() }).parse(input))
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
