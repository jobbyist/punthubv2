import draft from "@/lib/market/demo-article.json";
import { supabase } from "@/integrations/supabase/client";

export const NEWSROOM_CATEGORIES = [
  "company",
  "product",
  "pfie",
  "features",
  "community",
  "launch",
  "breaking",
  "editorial",
  "intelligence",
  "sports",
] as const;
export type NewsroomCategory = (typeof NEWSROOM_CATEGORIES)[number];

export interface NewsroomArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  cover_image_url: string | null;
  category: NewsroomCategory;
  author_name: string;
  published_at: string;
  updated_at: string | null;
  seo_title: string | null;
  seo_description: string | null;
  og_image_url: string | null;
  origin?: string | null;
  ai_model?: string | null;
  tags?: string[] | null;
  /** Set when the article is pinned above every unpinned one (newest pin first). */
  pinned_at?: string | null;
  /** Optional same-origin explainer video (e.g. /newsroom/x.mp4), shown under the excerpt. */
  video_url?: string | null;
  video_poster_url?: string | null;
}

export type NewsroomSummary = Omit<NewsroomArticle, "body" | "video_url" | "video_poster_url">;

const SUMMARY_COLUMNS =
  "id, slug, title, excerpt, cover_image_url, category, author_name, published_at, updated_at, seo_title, seo_description, og_image_url, origin, ai_model, tags, pinned_at";

export function isCategory(value: unknown): value is NewsroomCategory {
  return typeof value === "string" && (NEWSROOM_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Published articles only, pinned articles first (newest pin first), then newest published first. Row level security already hides drafts, review, scheduled and archived items from
 * everyone but admins, and the filters here keep an admin's own view of the public pages honest.
 */
export async function fetchPublished(opts: {
  category?: NewsroomCategory;
  limit?: number;
}): Promise<NewsroomSummary[]> {
  let q = supabase
    .from("newsroom_articles")
    .select(SUMMARY_COLUMNS)
    .eq("status", "PUBLISHED")
    .lte("published_at", new Date().toISOString())
    .order("pinned_at", { ascending: false, nullsFirst: false })
    .order("published_at", { ascending: false })
    .limit(opts.limit ?? 50);
  if (opts.category) q = q.eq("category", opts.category);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as NewsroomSummary[];
}

export async function fetchArticle(slug: string): Promise<NewsroomArticle | null> {
  // REVIEW ONLY
  if (slug === "beat-the-market")
    return {
      id: "demo", slug, title: draft.title, excerpt: draft.excerpt, body: draft.body,
      cover_image_url: "/newsroom/market-features.png", og_image_url: "/newsroom/market-features.png",
      category: "product", author_name: "Puntr", origin: "manual", published_at: "2026-12-29T07:00:00Z",
      updated_at: "2026-12-29T07:00:00Z", seo_title: draft.seo_title, seo_description: draft.seo_description,
      tags: ["product", "market-moves", "beat-the-market", "soccer"], video_url: null, video_poster_url: null,
    } as unknown as NewsroomArticle;
  const { data, error } = await supabase
    .from("newsroom_articles")
    .select(`${SUMMARY_COLUMNS}, body, video_url, video_poster_url`)
    .eq("slug", slug)
    .eq("status", "PUBLISHED")
    .lte("published_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as NewsroomArticle | null) ?? null;
}

export type NewsroomFeedItem = Pick<
  NewsroomArticle,
  | "slug"
  | "title"
  | "excerpt"
  | "body"
  | "category"
  | "author_name"
  | "published_at"
  | "updated_at"
  | "seo_description"
  | "cover_image_url"
  | "og_image_url"
  | "tags"
>;

/** Published articles with their text, newest first, for the sitemaps and the RSS feed (thin ones are filtered there). */
export async function fetchPublishedFeed(limit = 500): Promise<NewsroomFeedItem[]> {
  const { data, error } = await supabase
    .from("newsroom_articles")
    .select(
      "slug, title, excerpt, body, category, author_name, published_at, updated_at, seo_description, cover_image_url, og_image_url, tags",
    )
    .eq("status", "PUBLISHED")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as NewsroomFeedItem[];
}

export interface ArticleSource {
  ordinal: number;
  url: string;
  domain: string;
  title: string;
}

/** Cited public sources of a published article (editorial transparency). Empty for hand-written articles. */
export async function fetchArticleSources(slug: string): Promise<ArticleSource[]> {
  const { data, error } = await (
    supabase as unknown as import("@supabase/supabase-js").SupabaseClient
  ).rpc("content_article_sources", { p_slug: slug });
  if (error) return [];
  return (data ?? []) as ArticleSource[];
}

const SITE_URL = "https://puntr.co.za";

/** Absolute share image for an article. SVG covers are not shown by social networks, so they fall back. */
export function shareImage(a: Pick<NewsroomArticle, "og_image_url" | "cover_image_url">): string {
  const pick =
    a.og_image_url ||
    (a.cover_image_url && !a.cover_image_url.startsWith("/api/") ? a.cover_image_url : null);
  if (!pick) return `${SITE_URL}/og/puntr.png`;
  return pick.startsWith("http") ? pick : `${SITE_URL}${pick.startsWith("/") ? "" : "/"}${pick}`;
}
