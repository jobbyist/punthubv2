/**
 * Search-engine helpers for Newsroom articles (SEO audit, 19 Dec 2026). Everything here is pure and works for
 * every article, hand-written or generated, so current and future articles get the same treatment without
 * anyone editing them: page titles and descriptions of the right length, a `noindex` on very thin pages,
 * NewsArticle structured data, related articles chosen by shared tags, links from the text to Puntr's team
 * and competition pages, and the checklist the admin Newsroom desk shows before an article goes live.
 */
import type { ArticleBlock } from "@/lib/newsroom-layout";
import { stripInline } from "@/lib/newsroom-inline";

export const SITE_URL = "https://puntr.co.za";

/** Below this many words an article is too thin to help in search, so it is kept out of the index (links still count). */
export const THIN_WORDS = 200;
/** Search results cut titles at about 60 characters and descriptions at about 160. */
export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 70;
export const DESCRIPTION_MAX = 160;
/** At most this many automatic links to team and competition pages in one article. */
export const MAX_AUTO_LINKS = 8;

/** Tags used for internal testing that should never show to readers or search engines. */
const HIDDEN_TAGS = new Set(["gemini-comparison"]);

/** Words in the readable text of a body: markup, image lines and link targets left out. */
export function wordCount(body: string): number {
  const text = body
    .split("\n")
    .filter((l) => !/^!\[[^\]\n]*\]\([^)\s]+\)$/.test(l.trim()))
    .map((l) => stripInline(l.replace(/^(## |- |\d{1,2}[.)] +)/, "")))
    .join(" ");
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return words ? words.length : 0;
}

export function isThin(body: string): boolean {
  return wordCount(body) < THIN_WORDS;
}

/** Tags fit for readers and search engines (internal test tags dropped, duplicates removed). */
export function publicTags(tags: string[] | null | undefined): string[] {
  const out: string[] = [];
  for (const raw of tags ?? []) {
    const tag = raw.trim().toLowerCase();
    if (tag && !HIDDEN_TAGS.has(tag) && !out.includes(tag)) out.push(tag);
  }
  return out;
}

/** Cuts text to `max` characters at a word boundary, ending with an ellipsis when something was cut. */
export function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.–-]+$/, "")}…`;
}

interface SeoFields {
  title: string;
  excerpt: string;
  seo_title: string | null;
  seo_description: string | null;
}

/** The `<title>`: the SEO title (or headline), with "| Puntr" added only when it still fits in about 60 characters. */
export function pageTitle(a: Pick<SeoFields, "title" | "seo_title">): string {
  const base = clip(stripInline(a.seo_title || a.title), 70);
  if (/\bPuntr\b/.test(base)) return base;
  const branded = `${base} | Puntr`;
  return branded.length <= TITLE_MAX + 5 ? branded : base;
}

/** The meta description: the SEO description, or the standfirst, cut to 160 characters at a word boundary. */
export function metaDescription(a: Pick<SeoFields, "excerpt" | "seo_description">): string {
  const pick =
    a.seo_description && a.seo_description.trim().length >= DESCRIPTION_MIN
      ? a.seo_description
      : a.excerpt || a.seo_description || "";
  return clip(stripInline(pick), DESCRIPTION_MAX);
}

export function absoluteUrl(path: string): string {
  return path.startsWith("http") ? path : `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function articleUrl(slug: string): string {
  return `${SITE_URL}/newsroom/${slug}`;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Links from article text to Puntr's own team and competition pages                                            */
/* ------------------------------------------------------------------------------------------------------------ */

export interface LinkTarget {
  /** Exact words to find in the text (case-sensitive, whole words). */
  name: string;
  /** Site path, e.g. /teams/orlando-pirates or /competitions/betway-premiership. */
  href: string;
  kind: "team" | "competition";
  /** Display name of the page, for structured data. */
  label: string;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A whole-word, case-sensitive matcher for many names at once, longest name first. */
function matcher(targets: LinkTarget[]): RegExp | null {
  const names = [...new Set(targets.map((t) => t.name))]
    .filter((n) => n.length >= 4)
    .sort((a, b) => b.length - a.length);
  if (!names.length) return null;
  return new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${names.map(escapeRegex).join("|")})(?![\\p{L}\\p{N}])`,
    "gu",
  );
}

/** Splits a paragraph into pieces that are already links or bold (left alone) and plain text (may be linked). */
function plainRuns(text: string): { text: string; plain: boolean }[] {
  const out: { text: string; plain: boolean }[] = [];
  const MARKUP = /\[[^\]\n]+\]\([^)\s]+\)|\*\*[^*\n]+\*\*/g;
  let last = 0;
  for (const m of text.matchAll(MARKUP)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ text: text.slice(last, i), plain: true });
    out.push({ text: m[0], plain: false });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), plain: true });
  return out;
}

/**
 * Turns the first mention of each known team or competition into a `[name](/path)` link, in paragraphs and list
 * items only (never in headings, image captions, existing links or bold text). At most `max` links per article,
 * and never to a page the article already links to. Returns new blocks and the pages that were linked, in order.
 */
export function autoLinkBlocks(
  blocks: ArticleBlock[],
  targets: LinkTarget[],
  max = MAX_AUTO_LINKS,
): { blocks: ArticleBlock[]; linked: LinkTarget[] } {
  const re = matcher(targets);
  if (!re || max <= 0) return { blocks, linked: [] };
  const byName = new Map<string, LinkTarget>();
  for (const t of targets) if (!byName.has(t.name)) byName.set(t.name, t);

  const already = new Set<string>();
  for (const b of blocks) {
    const texts = b.type === "p" ? [b.text] : b.type === "ul" || b.type === "ol" ? b.items : [];
    for (const t of texts)
      for (const m of t.matchAll(/\]\((\/[^)\s]*)\)/g)) already.add(m[1]!.split(/[?#]/)[0]!);
  }
  const linked: LinkTarget[] = [];
  const link = (text: string): string =>
    plainRuns(text)
      .map((run) =>
        run.plain
          ? run.text.replace(re, (name) => {
              const target = byName.get(name);
              if (!target || linked.length >= max || already.has(target.href)) return name;
              already.add(target.href);
              linked.push(target);
              return `[${name}](${target.href})`;
            })
          : run.text,
      )
      .join("");

  const out = blocks.map((b): ArticleBlock => {
    if (linked.length >= max) return b;
    if (b.type === "p") return { ...b, text: link(b.text) };
    if (b.type === "ul" || b.type === "ol") return { ...b, items: b.items.map(link) };
    return b;
  });
  return { blocks: out, linked };
}

/** Teams and competitions the article mentions (whole words), for structured data. */
export function mentionedTargets(body: string, targets: LinkTarget[]): LinkTarget[] {
  const re = matcher(targets);
  if (!re) return [];
  const byName = new Map(targets.map((t) => [t.name, t] as const));
  const seen = new Set<string>();
  const out: LinkTarget[] = [];
  for (const m of stripInline(body).matchAll(re)) {
    const t = byName.get(m[0]);
    if (t && !seen.has(t.href)) {
      seen.add(t.href);
      out.push(t);
    }
  }
  return out;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Related articles                                                                                             */
/* ------------------------------------------------------------------------------------------------------------ */

interface RelatedCandidate {
  slug: string;
  category: string;
  tags?: string[] | null;
  published_at: string;
}

/**
 * The articles most related to `a`: shared tags count most, then the same category, then how recent they are.
 * Thin articles are never suggested when `thin` says so. Always returns up to `limit` articles when there are any.
 */
export function relatedArticles<T extends RelatedCandidate>(
  a: RelatedCandidate,
  candidates: T[],
  limit = 4,
  thin: (c: T) => boolean = () => false,
): T[] {
  const mine = new Set(publicTags(a.tags));
  const now = Date.parse(a.published_at) || Date.now();
  return candidates
    .filter((c) => c.slug !== a.slug && !thin(c))
    .map((c) => {
      const shared = publicTags(c.tags).filter((t) => mine.has(t)).length;
      const days = Math.abs(now - (Date.parse(c.published_at) || now)) / 86_400_000;
      return {
        c,
        score: shared * 3 + (c.category === a.category ? 2 : 0) - Math.min(days, 60) / 30,
      };
    })
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((x) => x.c);
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Structured data                                                                                              */
/* ------------------------------------------------------------------------------------------------------------ */

export interface JsonLdArticle extends SeoFields {
  slug: string;
  body: string;
  category: string;
  author_name: string;
  published_at: string;
  updated_at: string | null;
  tags?: string[] | null;
  cover_image_url: string | null;
}

/** NewsArticle structured data with images, word count, the author and the teams and leagues it is about. */
export function articleJsonLd(
  a: JsonLdArticle,
  opts: { shareImage: string; categoryLabel: string; mentions?: LinkTarget[] },
) {
  const url = articleUrl(a.slug);
  const cover = absoluteUrl(a.cover_image_url || `/api/newsroom-cover/${a.slug}`);
  const images = [...new Set([opts.shareImage, cover])];
  const tags = publicTags(a.tags);
  const team = (a.author_name || "").toLowerCase().includes("team");
  const mentions = opts.mentions ?? [];
  const entity = (t: LinkTarget) => ({
    "@type": t.kind === "team" ? "SportsTeam" : "SportsOrganization",
    name: t.label,
    url: absoluteUrl(t.href),
    ...(t.kind === "team" ? { sport: "Soccer" } : {}),
  });
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: clip(stripInline(a.title), 110),
    description: metaDescription(a),
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: a.published_at,
    dateModified: a.updated_at ?? a.published_at,
    inLanguage: "en-ZA",
    articleSection: opts.categoryLabel,
    wordCount: wordCount(a.body),
    image: images,
    thumbnailUrl: opts.shareImage,
    author: team
      ? { "@type": "Organization", name: a.author_name, url: `${SITE_URL}/about` }
      : { "@type": "Person", name: a.author_name, url: `${SITE_URL}/about` },
    publisher: {
      "@type": "Organization",
      name: "Puntr",
      url: `${SITE_URL}/`,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/puntrlogo.png` },
    },
    isPartOf: { "@type": "WebSite", name: "Puntr", url: `${SITE_URL}/` },
    ...(tags.length ? { keywords: tags.join(", ") } : {}),
    ...(mentions.length ? { about: mentions.slice(0, 3).map(entity) } : {}),
    ...(mentions.length > 3 ? { mentions: mentions.slice(3, 12).map(entity) } : {}),
    isAccessibleForFree: true,
  };
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Checklist for the admin Newsroom desk                                                                        */
/* ------------------------------------------------------------------------------------------------------------ */

/** Every check code; each has copy at `admin:desk.seo.<code>` (checked by a test). */
export const SEO_CHECK_CODES = [
  "title_long",
  "seo_title_missing",
  "description_short",
  "description_long",
  "thin",
  "no_headings",
  "no_images",
  "no_internal_links",
  "few_tags",
] as const;
export type SeoCheckCode = (typeof SEO_CHECK_CODES)[number];

export interface SeoCheck {
  code: SeoCheckCode;
  /** Numbers for the message, e.g. the current length or word count. */
  value?: number;
  /** "fix" keeps the article out of search or hurts it a lot; "tip" is a smaller gain. */
  level: "fix" | "tip";
}

/** Every SEO check that an article fails. Auto links count as internal links when `targets` are given. */
export function seoChecks(
  a: Pick<JsonLdArticle, "title" | "excerpt" | "seo_title" | "seo_description" | "body" | "tags">,
  blocks: ArticleBlock[],
  targets: LinkTarget[] = [],
): SeoCheck[] {
  const out: SeoCheck[] = [];
  const title = (a.seo_title || a.title).trim();
  if (!a.seo_title?.trim()) out.push({ code: "seo_title_missing", level: "tip" });
  if (title.length > TITLE_MAX) out.push({ code: "title_long", value: title.length, level: "tip" });
  const desc = (a.seo_description || a.excerpt || "").trim();
  if (desc.length < DESCRIPTION_MIN)
    out.push({ code: "description_short", value: desc.length, level: "fix" });
  if (desc.length > DESCRIPTION_MAX)
    out.push({ code: "description_long", value: desc.length, level: "tip" });
  const words = wordCount(a.body);
  if (words < THIN_WORDS) out.push({ code: "thin", value: words, level: "fix" });
  if (!blocks.some((b) => b.type === "h2")) out.push({ code: "no_headings", level: "tip" });
  if (!blocks.some((b) => b.type === "img")) out.push({ code: "no_images", level: "tip" });
  const hasLink =
    /\]\(\/[^)\s]*\)/.test(a.body) || autoLinkBlocks(blocks, targets).linked.length > 0;
  if (!hasLink) out.push({ code: "no_internal_links", level: "tip" });
  const tags = publicTags(a.tags).length;
  if (tags < 2) out.push({ code: "few_tags", value: tags, level: "tip" });
  return out;
}
