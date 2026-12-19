/**
 * Recent Betway Premiership headlines for the PSL hub. Only trusted news sites are used: the PSL itself, South African
 * broadcasters and newspapers, and established football desks. Bookmaker, tipster, odds and social sites never appear.
 */

/** Sites the PSL news search may return. Order is display preference when two sites carry the same story. */
export const PSL_NEWS_DOMAINS = [
  "psl.co.za",
  "supersport.com",
  "sabcsport.com",
  "sabcnews.com",
  "kickoff.com",
  "soccerladuma.co.za",
  "idiskitimes.co.za",
  "farpost.co.za",
  "news24.com",
  "iol.co.za",
  "timeslive.co.za",
  "citizen.co.za",
  "ewn.co.za",
  "sowetanlive.co.za",
  "espn.com",
  "goal.com",
  "bbc.com",
] as const;

/** Display names for the sites, so a headline says where it is from. */
export const PSL_NEWS_SITE_NAMES: Record<(typeof PSL_NEWS_DOMAINS)[number], string> = {
  "psl.co.za": "PSL",
  "supersport.com": "SuperSport",
  "sabcsport.com": "SABC Sport",
  "sabcnews.com": "SABC News",
  "kickoff.com": "KickOff",
  "soccerladuma.co.za": "Soccer Laduma",
  "idiskitimes.co.za": "iDiski Times",
  "farpost.co.za": "FARPost",
  "news24.com": "News24",
  "iol.co.za": "IOL",
  "timeslive.co.za": "TimesLIVE",
  "citizen.co.za": "The Citizen",
  "ewn.co.za": "EWN",
  "sowetanlive.co.za": "Sowetan",
  "espn.com": "ESPN",
  "goal.com": "GOAL",
  "bbc.com": "BBC Sport",
};

/** The trusted site a URL belongs to (subdomains included), or null. */
export function trustedNewsDomain(url: string): (typeof PSL_NEWS_DOMAINS)[number] | null {
  let host: string;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    host = u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
  return PSL_NEWS_DOMAINS.find((d) => host === d || host.endsWith(`.${d}`)) ?? null;
}

export function siteName(domain: string): string {
  return (PSL_NEWS_SITE_NAMES as Record<string, string>)[domain] ?? domain;
}

/** Section, tag, table and listing pages are not articles. */
const NOT_ARTICLE =
  /\/(tag|tags|category|categories|topic|topics|author|authors|search|video|videos|gallery|galleries|fixtures|results|log|logs|table|tables|standings|tournament|teams?|players?|live|live-scores)(\/|$)/i;

export function looksLikeArticle(url: string): boolean {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/+$/, "");
    if (NOT_ARTICLE.test(`${path}/`)) return false;
    const segments = path.split("/").filter(Boolean);
    // Articles have a slug: at least one segment with three or more words.
    return segments.some((s) => s.split(/[-_]/).filter(Boolean).length >= 3);
  } catch {
    return false;
  }
}

/** Drops a trailing " - Site" / " | Site" from a headline and tidies the spacing. */
export function cleanHeadline(title: string): string {
  const t = title.replace(/\s+/g, " ").trim();
  const cut = t.replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/, "").trim();
  return (cut.length >= 15 ? cut : t).slice(0, 300);
}

export interface NewsCandidate {
  url: string;
  title: string;
  publishedAt: string | null;
}

export interface NewsRow {
  url: string;
  title: string;
  source_domain: string;
  published_at: string;
}

/**
 * Keeps trusted, dated, recent articles with a real headline, one per URL, newest first. A result with no publish date
 * is left out, because the hub only shows news with a date.
 */
export function selectHeadlines(
  hits: readonly NewsCandidate[],
  now: Date,
  maxAgeDays = 10,
  limit = 20,
): NewsRow[] {
  const oldest = now.getTime() - maxAgeDays * 86_400_000;
  const seen = new Set<string>();
  const rows: NewsRow[] = [];
  for (const h of hits) {
    const domain = trustedNewsDomain(h.url);
    if (!domain || !looksLikeArticle(h.url)) continue;
    const published = h.publishedAt ? Date.parse(h.publishedAt) : NaN;
    if (!Number.isFinite(published) || published < oldest || published > now.getTime() + 86_400_000)
      continue;
    const title = cleanHeadline(h.title);
    if (title.length < 15) continue;
    const url = h.url.split("#")[0]!;
    if (seen.has(url)) continue;
    seen.add(url);
    rows.push({
      url,
      title,
      source_domain: domain,
      published_at: new Date(published).toISOString(),
    });
  }
  return rows.sort((a, b) => b.published_at.localeCompare(a.published_at)).slice(0, limit);
}
