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
          const { fetchPublished } = await import("@/lib/newsroom");
          articleEntries = (await fetchPublished({ limit: 500 })).map((a) => ({
            path: `/newsroom/${a.slug}`,
            changefreq: "monthly",
            priority: "0.6",
            lastmod: a.published_at.slice(0, 10),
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
          ...teamEntries,
        ].map((e) =>
          [
            `  <url>`,
            `    <loc>${BASE_URL}${e.path}</loc>`,
            e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`,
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
