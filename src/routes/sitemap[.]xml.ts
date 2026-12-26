import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

import {
  competitionPath,
  directoryCompetitions,
  FEATURED_COMPETITION,
} from "@/lib/competitions/directory";

const BASE_URL = "https://puntr.co.za";

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
  lastmod?: string;
  /** Pictures on the page (image sitemap extension), absolute URLs. */
  images?: { loc: string; title?: string }[];
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function staticEntries(today: string): SitemapEntry[] {
  return [
    // Real public routes only. Add new routes here when they ship.
    { path: "/", changefreq: "daily", priority: "1.0", lastmod: today },
    { path: "/join", changefreq: "monthly", priority: "0.8", lastmod: today },
    { path: "/discover", changefreq: "hourly", priority: "0.9", lastmod: today },
    { path: "/fixtures", changefreq: "hourly", priority: "0.9", lastmod: today },
    { path: "/duels", changefreq: "hourly", priority: "0.7", lastmod: today },
    { path: "/pools", changefreq: "monthly", priority: "0.7", lastmod: today },
    { path: "/tables", changefreq: "daily", priority: "0.8", lastmod: today },
    { path: "/teams", changefreq: "daily", priority: "0.8", lastmod: today },
    { path: "/competitions", changefreq: "daily", priority: "0.85", lastmod: today },
    // One page per covered league; the Betway Premiership hub ranks highest (owner, 19 Dec 2026).
    ...directoryCompetitions().map((c): SitemapEntry => ({
      path: competitionPath(c),
      changefreq: "daily",
      priority: c.key === FEATURED_COMPETITION ? "0.9" : "0.6",
      lastmod: today,
    })),
    { path: "/market-moves", changefreq: "hourly", priority: "0.7", lastmod: today },
    { path: "/beat-the-market", changefreq: "daily", priority: "0.6", lastmod: today },
    { path: "/puntr-v-the-market", changefreq: "weekly", priority: "0.7", lastmod: today },
    { path: "/betslip-builder", changefreq: "daily", priority: "0.8", lastmod: today },
    { path: "/betslip-converter", changefreq: "monthly", priority: "0.7", lastmod: today },
    { path: "/slips", changefreq: "daily", priority: "0.6", lastmod: today },
    { path: "/results", changefreq: "hourly", priority: "0.8", lastmod: today },
    { path: "/leaderboards", changefreq: "daily", priority: "0.85", lastmod: today },
    { path: "/forum", changefreq: "daily", priority: "0.85", lastmod: today },
    { path: "/pricing", changefreq: "weekly", priority: "0.8", lastmod: today },
    { path: "/how-it-works", changefreq: "monthly", priority: "0.75", lastmod: today },
    { path: "/punt-ai", changefreq: "monthly", priority: "0.7", lastmod: today },
    { path: "/support", changefreq: "monthly", priority: "0.7", lastmod: today },
    { path: "/newsroom", changefreq: "daily", priority: "0.7", lastmod: today },
    { path: "/about", changefreq: "monthly", priority: "0.6", lastmod: today },
    { path: "/bookmakers", changefreq: "monthly", priority: "0.7", lastmod: today },
    { path: "/referrals", changefreq: "monthly", priority: "0.7", lastmod: today },
    { path: "/brand-ambassadors", changefreq: "monthly", priority: "0.6", lastmod: today },
    { path: "/no-punt-intended", changefreq: "weekly", priority: "0.7", lastmod: today },
    { path: "/fantasy-arena", changefreq: "weekly", priority: "0.7", lastmod: today },
    { path: "/responsible-play", changefreq: "monthly", priority: "0.6", lastmod: today },
    { path: "/roadmap", changefreq: "weekly", priority: "0.6", lastmod: today },
    ...["soccer", "basketball", "rugby", "racing", "combat", "athletics", "cricket", "tennis"].map(
      (s): SitemapEntry => ({
        path: `/sports/${s}`,
        changefreq: "weekly",
        priority: s === "soccer" ? "0.8" : "0.6",
        lastmod: today,
      }),
    ),
    // Legal / trust pages (important for SA gambling compliance & YMYL)
    { path: "/privacy", changefreq: "yearly", priority: "0.3", lastmod: today },
    { path: "/terms", changefreq: "yearly", priority: "0.3", lastmod: today },
    { path: "/cookies", changefreq: "yearly", priority: "0.3", lastmod: today },
    { path: "/refunds", changefreq: "yearly", priority: "0.3", lastmod: today },
    { path: "/affiliate-disclosure", changefreq: "yearly", priority: "0.3", lastmod: today },
    { path: "/verify", changefreq: "monthly", priority: "0.4", lastmod: today },
  ];
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        let articleEntries: SitemapEntry[] = [];
        try {
          const { fetchPublishedFeed, shareImage } = await import("@/lib/newsroom");
          const { absoluteUrl, isThin } = await import("@/lib/newsroom-seo");
          const { stripInline } = await import("@/lib/newsroom-inline");
          // Thin articles carry noindex, so they stay out of the sitemap; lastmod follows the last edit.
          articleEntries = (await fetchPublishedFeed(500))
            .filter((a) => !isThin(a.body))
            .map((a) => {
              const title = stripInline(a.title);
              const cover = absoluteUrl(a.cover_image_url || `/api/newsroom-cover/${a.slug}`);
              const inline = [...a.body.matchAll(/^!\[([^\]\n]*)\]\((\/[^)\s]+)\)$/gm)].map(
                (m) => ({
                  loc: absoluteUrl(m[2]!),
                  title: m[1] || title,
                }),
              );
              const images = [{ loc: shareImage(a), title }, { loc: cover, title }, ...inline];
              return {
                path: `/newsroom/${a.slug}`,
                changefreq: "weekly" as const,
                priority: "0.6",
                lastmod: (a.updated_at ?? a.published_at).slice(0, 10),
                images: images.filter((img, i) => images.findIndex((x) => x.loc === img.loc) === i),
              };
            });
        } catch {
          /* sitemap still serves the static routes */
        }
        // NO PUNT INTENDED. issues once they are live (scheduled ones appear on their release date).
        let npiEntries: SitemapEntry[] = [];
        try {
          const { fetchLiveIssues } = await import("@/lib/npi-magazine");
          npiEntries = (await fetchLiveIssues(200)).map((i) => ({
            path: `/no-punt-intended/${i.slug}`,
            changefreq: "monthly" as const,
            priority: "0.6",
            lastmod: i.publishedAt.slice(0, 10),
            images: [
              {
                loc: `https://puntr.co.za${i.cover}`,
                title: `NO PUNT INTENDED. Vol. ${i.volume}: ${i.title}`,
              },
              { loc: `https://puntr.co.za${i.shareImage}`, title: i.title },
            ],
          }));
        } catch {
          /* sitemap still serves the static routes */
        }
        const today = new Date().toISOString().slice(0, 10);
        let teamEntries: SitemapEntry[] = [];
        try {
          const { fetchDirectory } = await import("@/lib/teams/directory");
          // PSL clubs first and highest (owner, 19 Dec 2026); team pages change with every fixture and table update.
          const { isPslTeam } = await import("@/lib/teams/seo");
          teamEntries = (await fetchDirectory())
            .map((t) => ({ t, psl: isPslTeam(t) }))
            .sort((a, b) => Number(b.psl) - Number(a.psl))
            .map(({ t, psl }) => ({
              path: `/teams/${t.slug}`,
              changefreq: "daily",
              priority: psl ? "0.8" : t.standing || t.nextFixture ? "0.6" : "0.5",
              lastmod: today,
            }));
        } catch {
          /* sitemap still serves the static routes */
        }
        // One indexable page per PSL slate fixture: from three days ago to three weeks ahead (about 8 to 12 a week).
        let pslEntries: SitemapEntry[] = [];
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const from = new Date(Date.now() - 3 * 86_400_000).toISOString();
          const to = new Date(Date.now() + 21 * 86_400_000).toISOString();
          const { data } = await supabaseAdmin
            .from("fixtures")
            .select("id, status")
            .eq("competition", "Betway Premiership")
            .in("status", ["scheduled", "live", "finished"])
            .gte("kickoff_at", from)
            .lte("kickoff_at", to)
            .limit(200);
          pslEntries = (data ?? []).map((f) => ({
            path: `/match/${f.id}`,
            changefreq: f.status === "finished" ? "weekly" : "hourly",
            priority: "0.7",
            lastmod: today,
          }));
        } catch {
          /* sitemap still serves the static routes */
        }
        const urls = [
          ...staticEntries(today),
          ...pslEntries,
          ...articleEntries,
          ...npiEntries,
          ...teamEntries,
        ].map((e) =>
          [
            `  <url>`,
            `    <loc>${xmlEscape(BASE_URL + e.path)}</loc>`,
            e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            ...(e.images ?? []).map((img) =>
              [
                `    <image:image>`,
                `      <image:loc>${xmlEscape(img.loc)}</image:loc>`,
                img.title ? `      <image:title>${xmlEscape(img.title)}</image:title>` : null,
                `    </image:image>`,
              ]
                .filter(Boolean)
                .join("\n"),
            ),
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600, s-maxage=3600",
          },
        });
      },
    },
  },
});
