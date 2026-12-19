/**
 * Free PUNT AI previews for Betway Premiership matches (owner, 19 Dec 2026: "PUNT AI previews for every match").
 * The previews are written ahead by the `psl-previews` job (`/api/cron/psl-previews`) and stored with the other
 * match write-ups. Reading them is public and costs nothing; no member data is involved.
 */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { PSL_NAME } from "@/lib/competitions/directory";

export interface PslPreview {
  fixtureId: string;
  answer: string;
  sources: { title: string; url: string; domain?: string }[];
  researchedAt: string;
  language: "en" | "af";
}

/** Stored previews for up to 40 PSL fixtures, in the member's language where written, otherwise English. */
export const getPslPreviews = createServerFn({ method: "GET" })
  .validator((d: unknown) =>
    z
      .object({
        fixtureIds: z.array(z.string().uuid()).max(40),
        language: z.enum(["en", "af"]).default("en"),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<PslPreview[]> => {
    if (data.fixtureIds.length === 0) return [];
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const db = supabaseAdmin as unknown as SupabaseClient;
      const [{ data: fixtures }, { data: switchRow }] = await Promise.all([
        db
          .from("fixtures")
          .select("id")
          .in("id", data.fixtureIds)
          .eq("competition", PSL_NAME)
          .eq("sport", "soccer"),
        db.from("app_settings").select("value").eq("key", "punt_ai_enabled").maybeSingle(),
      ]);
      // Admin > PUNT AI is the off switch: previews are hidden with the rest of PUNT AI.
      if (switchRow?.value !== "true") return [];
      const ids = ((fixtures ?? []) as { id: string }[]).map((f) => f.id);
      if (ids.length === 0) return [];
      const { data: rows } = await db
        .from("punt_ai_writeups")
        .select("fixture_id, language, answer, sources, researched_at")
        .in("fixture_id", ids)
        .in("language", ["en", data.language]);
      const best = new Map<string, PslPreview>();
      for (const r of (rows ?? []) as {
        fixture_id: string;
        language: "en" | "af";
        answer: string;
        sources: PslPreview["sources"] | null;
        researched_at: string;
      }[]) {
        const have = best.get(r.fixture_id);
        if (have && have.language === data.language) continue;
        best.set(r.fixture_id, {
          fixtureId: r.fixture_id,
          answer: String(r.answer),
          sources: Array.isArray(r.sources) ? r.sources : [],
          researchedAt: String(r.researched_at),
          language: r.language,
        });
      }
      return ids.flatMap((id) => (best.has(id) ? [best.get(id)!] : []));
    } catch (error) {
      console.error("psl previews read failed", error);
      return [];
    }
  });
