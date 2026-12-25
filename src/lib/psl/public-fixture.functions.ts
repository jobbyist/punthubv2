/**
 * Public, aggregate-only read for the indexable fixture page. Returns percentages of human Match result picks
 * once a fixture has enough of them; never usernames, never individual picks, never AI profiles.
 */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { communitySplit, type PublicSplit } from "./community-split";

export const getPublicFixtureSplit = createServerFn({ method: "GET" })
  .validator((d: unknown) => z.object({ fixtureId: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<PublicSplit | null> => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const db = supabaseAdmin as unknown as SupabaseClient;
      const { data: picks } = await db
        .from("visible_predictions")
        .select("user_id, market, selection")
        .eq("fixture_id", data.fixtureId)
        .eq("market", "1X2")
        .limit(2000);
      const rows = (picks ?? []) as { user_id: string; market: string; selection: string }[];
      if (rows.length === 0) return null;
      const ids = [...new Set(rows.map((r) => r.user_id))];
      const { data: profiles } = await db
        .from("public_profiles")
        .select("id, is_ai_participant")
        .in("id", ids);
      const ai = new Set(
        ((profiles ?? []) as { id: string; is_ai_participant: boolean | null }[])
          .filter((p) => p.is_ai_participant)
          .map((p) => p.id),
      );
      return communitySplit(rows.map((r) => ({ ...r, is_ai_participant: ai.has(r.user_id) })));
    } catch {
      return null;
    }
  });
