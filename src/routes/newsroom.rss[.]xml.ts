import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * RSS feed of the Newsroom (newest 50 articles). Feed readers, news apps and search engines use it to find new
 * articles quickly; every article page links to it with rel="alternate".
 */
function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const Route = createFileRoute("/newsroom/rss.xml")({
  server: {
    handlers: {
      GET: async () => {
        const site = "https://puntr.co.za";
        let items: string[] = [];
        let lastBuild = new Date().toUTCString();
        try {
          const { fetchPublishedFeed, shareImage } = await import("@/lib/newsroom");
          const { articleUrl, metaDescription, publicTags } = await import("@/lib/newsroom-seo");
          const { stripInline } = await import("@/lib/newsroom-inline");
          const articles = await fetchPublishedFeed(50);
          if (articles[0]) lastBuild = new Date(articles[0].published_at).toUTCString();
          items = articles.map((a) => {
            const url = articleUrl(a.slug);
            return [
              `    <item>`,
              `      <title>${xmlEscape(stripInline(a.title))}</title>`,
              `      <link>${xmlEscape(url)}</link>`,
              `      <guid isPermaLink="true">${xmlEscape(url)}</guid>`,
              `      <description>${xmlEscape(metaDescription(a))}</description>`,
              `      <pubDate>${new Date(a.published_at).toUTCString()}</pubDate>`,
              `      <dc:creator>${xmlEscape(a.author_name)}</dc:creator>`,
              ...publicTags(a.tags).map((t) => `      <category>${xmlEscape(t)}</category>`),
              `      <media:content url="${xmlEscape(shareImage(a))}" medium="image" />`,
              `    </item>`,
            ].join("\n");
          });
        } catch {
          /* an empty feed is still valid */
        }
        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">`,
          `  <channel>`,
          `    <title>Puntr Newsroom</title>`,
          `    <link>${site}/newsroom</link>`,
          `    <description>Football news, analysis and product updates from Puntr, South Africa's sports prediction community.</description>`,
          `    <language>en-za</language>`,
          `    <lastBuildDate>${lastBuild}</lastBuildDate>`,
          `    <atom:link href="${site}/newsroom/rss.xml" rel="self" type="application/rss+xml" />`,
          ...items,
          `  </channel>`,
          `</rss>`,
        ].join("\n");
        return new Response(xml, {
          headers: {
            "Content-Type": "application/rss+xml; charset=utf-8",
            "Cache-Control": "public, max-age=900, s-maxage=900",
          },
        });
      },
    },
  },
});
