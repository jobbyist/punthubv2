/** Admin > PUNT AI quality checklist. Every function re-checks is_admin(). */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { matchesQuestion } from "@/lib/punt-ai-quality";

export type QualityStatus = "todo" | "passed" | "failed";
export interface QualityCheck {
  id: string;
  release: string;
  position: number;
  category: string;
  question: string;
  status: QualityStatus;
  notes: string;
  asked: string | null;
  answer: string | null;
}

async function adminDb(context: unknown) {
  const { supabase, userId } = context as { supabase: SupabaseClient; userId: string };
  const { data, error } = await supabase.rpc("is_admin");
  if (error || data !== true) throw new Error("Admin permission required.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { db: supabaseAdmin as unknown as SupabaseClient, userId };
}

/** The question set of the newest release, with the stored chat behind each check. */
export const adminQualityChecks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<QualityCheck[]> => {
    const { db } = await adminDb(context);
    const newest = await db
      .from("punt_ai_quality_checks")
      .select("release")
      .order("created_at", { ascending: false })
      .limit(1);
    if (newest.error) throw new Error(newest.error.message);
    const release = (newest.data?.[0] as { release: string } | undefined)?.release;
    if (!release) return [];
    const { data, error } = await db
      .from("punt_ai_quality_checks")
      .select("id, release, position, category, question, status, notes, message_id")
      .eq("release", release)
      .order("position");
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as (QualityCheck & { message_id: string | null })[];
    const ids = rows.flatMap((r) => (r.message_id ? [r.message_id] : []));
    const messages = ids.length
      ? await db.from("punt_ai_messages").select("id, question, answer").in("id", ids)
      : { data: [], error: null };
    if (messages.error) throw new Error(messages.error.message);
    const byId = new Map(
      ((messages.data ?? []) as { id: string; question: string; answer: string }[]).map((m) => [
        m.id,
        m,
      ]),
    );
    return rows.map(({ message_id, ...row }) => ({
      ...row,
      notes: row.notes ?? "",
      asked: byId.get(message_id ?? "")?.question ?? null,
      answer: byId.get(message_id ?? "")?.answer ?? null,
    }));
  });

/** Saves a check and links the admin's own latest stored answer to that question. */
export const adminSaveQualityCheck = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string; status: QualityStatus; notes: string }) => {
    if (!["todo", "passed", "failed"].includes(input.status)) throw new Error("Invalid status.");
    return {
      id: String(input.id),
      status: input.status,
      notes: String(input.notes).slice(0, 1000),
    };
  })
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { db, userId } = await adminDb(context);
    const check = await db
      .from("punt_ai_quality_checks")
      .select("question")
      .eq("id", data.id)
      .maybeSingle();
    const question = (check.data as { question: string } | null)?.question;
    if (!question) return { ok: false };
    const recent = await db
      .from("punt_ai_messages")
      .select("id, question")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (recent.error) return { ok: false };
    const message = ((recent.data ?? []) as { id: string; question: string }[]).find((m) =>
      matchesQuestion(question, m.question),
    );
    const done = data.status !== "todo";
    const { error } = await db
      .from("punt_ai_quality_checks")
      .update({
        status: data.status,
        notes: data.notes || null,
        message_id: done ? (message?.id ?? null) : null,
        checked_by: done ? userId : null,
        checked_at: done ? new Date().toISOString() : null,
      })
      .eq("id", data.id);
    return { ok: !error };
  });
