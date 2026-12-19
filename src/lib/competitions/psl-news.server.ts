import type { SupabaseClient } from "@supabase/supabase-js";

import { FEATURED_COMPETITION } from "@/lib/competitions/directory";
import { PSL_NEWS_DOMAINS, selectHeadlines } from "@/lib/competitions/psl-news";

/**
 * Refreshes the PSL hub's headlines: one Parallel search over trusted football sites, behind the shared API budget
 * guard. Stores headline, site, publish time and link only, and drops headlines older than 30 days.
 */
export async function runPslNewsJob(now = new Date()): Promise<{
  stored: number;
  skipped?: string;
}> {
  const { readContentEnv } = await import("@/lib/content/config");
  const env = readContentEnv();
  if (!env.parallelKey) return { stored: 0, skipped: "no_search_key" };

  const { createParallelSearch } = await import("@/lib/content/providers.server");
  const { createQuotaClaim, guardSearch } = await import("@/lib/quota.server");
  const claim = await createQuotaClaim("psl-news", () => ({ competition: FEATURED_COMPETITION }));
  const search = guardSearch(createParallelSearch(env.parallelKey), claim);

  const hits = await search.search({
    objective:
      "The latest news articles about the South African Betway Premiership (PSL) and its clubs from the past week: match reports, team news, transfers and coaches.",
    queries: [
      "Betway Premiership news",
      "PSL news this week",
      "Kaizer Chiefs Orlando Pirates Sundowns news",
    ],
    maxResults: 30,
    includeDomains: [...PSL_NEWS_DOMAINS],
  });

  const rows = selectHeadlines(hits, now);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as SupabaseClient;
  if (rows.length > 0) {
    const { error } = await db.from("competition_news").upsert(
      rows.map((r) => ({
        ...r,
        competition_key: FEATURED_COMPETITION,
        fetched_at: now.toISOString(),
      })),
      { onConflict: "competition_key,url" },
    );
    if (error) throw error;
  }
  const cutoff = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const { error: deleteError } = await db
    .from("competition_news")
    .delete()
    .eq("competition_key", FEATURED_COMPETITION)
    .lt("fetched_at", cutoff);
  if (deleteError) throw deleteError;
  return { stored: rows.length };
}
