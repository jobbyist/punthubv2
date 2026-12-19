/**
 * The free PSL preview job: writes a PUNT AI preview for each Betway Premiership match kicking off in the next
 * three days that has none, or whose preview is more than a day old. English only; Afrikaans readers see the English
 * preview until an Afrikaans one is written. Stops at PUNT AI's switch, its spend ceilings and the per-run cap.
 * At about US$0.015 a preview and 8 PSL matches a week, this is roughly US$1 to US$2 a month.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { PSL_NAME } from "@/lib/competitions/directory";
import { puntAiOverCeiling } from "@/lib/punt-ai.logic";

export const PSL_PREVIEW_WINDOW_HOURS = 72;
export const PSL_PREVIEW_REFRESH_HOURS = 24;
export const PSL_PREVIEW_MAX_PER_RUN = 8;

export interface PslPreviewRun {
  checked: number;
  written: number;
  skipped: string | null;
  failed: number;
}

/** Fixtures that need a preview now: no stored English preview, or one researched more than a day ago. */
export function needsPreview(
  researchedAt: string | null | undefined,
  now: Date,
  refreshHours = PSL_PREVIEW_REFRESH_HOURS,
): boolean {
  if (!researchedAt) return true;
  const t = Date.parse(researchedAt);
  return !Number.isFinite(t) || now.getTime() - t > refreshHours * 3600_000;
}

export async function runPslPreviewJob(
  limit = PSL_PREVIEW_MAX_PER_RUN,
  now = new Date(),
): Promise<PslPreviewRun> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as SupabaseClient;
  const run: PslPreviewRun = { checked: 0, written: 0, skipped: null, failed: 0 };

  const { data: setting } = await db
    .from("app_settings")
    .select("value")
    .eq("key", "punt_ai_enabled")
    .maybeSingle();
  if (setting?.value !== "true") return { ...run, skipped: "punt_ai_off" };

  const to = new Date(now.getTime() + PSL_PREVIEW_WINDOW_HOURS * 3600_000).toISOString();
  const { data: fixtures, error } = await db
    .from("fixtures")
    .select("id, home, away, competition, kickoff_at")
    .eq("sport", "soccer")
    .eq("competition", PSL_NAME)
    .eq("status", "scheduled")
    .gt("kickoff_at", now.toISOString())
    .lte("kickoff_at", to)
    .order("kickoff_at", { ascending: true })
    .limit(30);
  if (error) throw error;
  const list = (fixtures ?? []) as {
    id: string;
    home: string;
    away: string;
    competition: string;
    kickoff_at: string;
  }[];
  run.checked = list.length;
  if (list.length === 0) return run;

  const { data: stored } = await db
    .from("punt_ai_writeups")
    .select("fixture_id, researched_at")
    .eq("language", "en")
    .in(
      "fixture_id",
      list.map((f) => f.id),
    );
  const researched = new Map(
    ((stored ?? []) as { fixture_id: string; researched_at: string }[]).map((r) => [
      r.fixture_id,
      r.researched_at,
    ]),
  );
  const due = list.filter((f) => needsPreview(researched.get(f.id), now)).slice(0, limit);

  const { researchFixtureWriteup } = await import("@/lib/punt-ai.functions");
  for (const fixture of due) {
    // Re-check spend before every preview, so one run can never push PUNT AI past its ceilings.
    const { data: spend, error: spendError } = await db
      .from("api_call_events")
      .select("estimated_cost_usd, claimed_at")
      .like("feature", "punt-ai:%")
      .gte("claimed_at", `${now.toISOString().slice(0, 7)}-01T00:00:00Z`)
      .limit(10000);
    if (spendError || puntAiOverCeiling(spend ?? [], new Date()))
      return { ...run, skipped: "spend_ceiling" };
    try {
      const written = await researchFixtureWriteup(db, fixture, "en", new Date());
      if (written) run.written += 1;
      else run.failed += 1;
    } catch (e) {
      console.error("psl preview failed", fixture.id, e);
      run.failed += 1;
    }
  }
  return run;
}
