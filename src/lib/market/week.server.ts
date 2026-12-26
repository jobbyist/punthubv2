import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { saDayKey } from "@/lib/format";
import { lastFullWeek } from "@/lib/market/week";
import type { Week } from "@/lib/market/week";
import { weekArticle } from "@/lib/market/week-article";

const db = supabaseAdmin as unknown as SupabaseClient;

/**
 * Freezes last week's scores and drafts the Newsroom story. Safe to run twice: the week is stored once, and a story
 * that is already there is never overwritten. Does nothing while the series is switched off.
 */
export async function closeWeek(now = new Date()) {
  const { data: state, error: stateError } = await db
    .from("app_settings")
    .select("value")
    .eq("key", "market_week_state")
    .maybeSingle();
  if (stateError) throw new Error(stateError.message);
  if (!state || (state as { value: string }).value === "off") return { skipped: "off" };

  const start = lastFullWeek(saDayKey(now));
  const { data, error } = await db.rpc("market_close_week", { p_start: start });
  if (error) throw new Error(error.message);
  const week = data as Week | null;
  if (!week) return { start, skipped: "too_few_matches" };

  const { data: row, error: rowError } = await db
    .from("market_weeks")
    .select("article_id")
    .eq("week_start", start)
    .single();
  if (rowError) throw new Error(rowError.message);
  if ((row as { article_id: string | null }).article_id) return { start, matches: week.matches };

  const { count, error: countError } = await db
    .from("market_weeks")
    .select("week_start", { count: "exact", head: true })
    .lte("week_start", start);
  if (countError) throw new Error(countError.message);
  const article = weekArticle(week, count ?? 1);
  const { data: saved, error: saveError } = await db
    .from("newsroom_articles")
    .insert({
      slug: article.slug,
      title: article.title,
      excerpt: article.excerpt,
      body: article.body,
      category: "community",
      status: "DRAFT",
      cover_image_url: "/newsroom/puntr-v-the-market.png",
      seo_title: article.seoTitle,
      seo_description: article.seoDescription,
      tags: article.tags,
    })
    .select("id")
    .single();
  if (saveError) throw new Error(saveError.message);
  const { error: linkError } = await db
    .from("market_weeks")
    .update({ article_id: (saved as { id: string }).id })
    .eq("week_start", start);
  if (linkError) throw new Error(linkError.message);
  return { start, matches: week.matches, draft: article.slug };
}
