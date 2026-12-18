/** Turns a marketing_links row into the page a /go/CODE visitor lands on. Pure, so it can be tested. */
export type ResolvedLink = {
  destination: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
};

const SITE_HOSTS = new Set(["puntr.co.za", "www.puntr.co.za"]);
const tag = (v: string | null) =>
  v
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, "_")
    .slice(0, 64) || "";

/** Only on-site destinations are followed; anything else lands on the home page. Returns path + query. */
export function shortLinkTarget(code: string, link: ResolvedLink): string {
  let path = "/";
  try {
    const raw = link.destination?.trim() ?? "";
    const url =
      raw.startsWith("/") && !raw.startsWith("//")
        ? new URL(raw, "https://puntr.co.za")
        : new URL(raw);
    if (SITE_HOSTS.has(url.hostname) || raw.startsWith("/")) path = url.pathname + url.search;
  } catch {
    /* an unreadable destination falls back to the home page */
  }
  const url = new URL(path, "https://puntr.co.za");
  const set = (k: string, v: string) => v && url.searchParams.set(k, v);
  set("utm_source", tag(link.utm_source));
  set("utm_medium", tag(link.utm_medium));
  set("utm_campaign", tag(link.utm_campaign));
  set("utm_content", tag(link.utm_content));
  set("utm_term", tag(link.utm_term));
  set("lc", code.toLowerCase());
  return url.pathname + url.search;
}
