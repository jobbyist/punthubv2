import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Google News sitemap: Newsroom articles published in the last two days (Google reads only those), so new
 * articles are found within minutes of going live. Listed in robots.txt next to the main sitemap.
 */
function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const Route = createFileRoute("/news-sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        let items: string[] = [];
        try {
          const { fetchPublishedFeed } = await import("@/lib/newsroom");
          const { articleUrl, isThin } = await import("@/lib/newsroom-seo");
          const { stripInline } = await import("@/lib/newsroom-inline");
          const since = Date.now() - 2 * 86_400_000;
          items = (await fetchPublishedFeed(100))
            .filter((a) => Date.parse(a.published_at) >= since && !isThin(a.body))
            .map((a) =>
              [
                `  <url>`,
                `    <loc>${xmlEscape(articleUrl(a.slug))}</loc>`,
                `    <news:news>`,
                `      <news:publication>`,
                `        <news:name>Puntr</news:name>`,
                `        <news:language>en</news:language>`,
                `      </news:publication>`,
                `      <news:publication_date>${xmlEscape(a.published_at)}</news:publication_date>`,
                `      <news:title>${xmlEscape(stripInline(a.title))}</news:title>`,
                `    </news:news>`,
                `  </url>`,
              ].join("\n"),
            );
        } catch {
          /* an empty news sitemap is still valid */
        }
        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">`,
          ...items,
          `</urlset>`,
        ].join("\n");
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=600, s-maxage=600",
          },
        });
      },
    },
  },
});
