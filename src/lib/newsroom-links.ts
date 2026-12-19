/**
 * The pages a Newsroom article may link to automatically: every team page in the Teams directory and every
 * competition page in the League Directory. Built from the same lists that make those pages, so a link never
 * points at a page that doesn't exist, and cached for half an hour because the lists change slowly.
 */
import { competitionPath, directoryCompetitions } from "@/lib/competitions/directory";
import type { LinkTarget } from "@/lib/newsroom-seo";

const TTL_MS = 30 * 60_000;
const RETRY_MS = 2 * 60_000;
let cache: { at: number; targets: LinkTarget[] } | null = null;

/** Team names that are also ordinary words or a city that more than one club shares, so they are never linked. */
const NEVER_LINK = new Set(["Nice", "Lens", "Hearts", "Athletic", "Paris", "Excelsior"]);

/** Other ways articles write a name: "AmaZulu" for "AmaZulu FC", "Champions League" for "UEFA Champions League". */
function variants(name: string): string[] {
  const out = [name];
  const noFc = name
    .replace(/\s+FC$/i, "")
    .replace(/^FC\s+/i, "")
    .trim();
  if (noFc !== name && noFc.length >= 5) out.push(noFc);
  if (/^UEFA\s+/.test(name)) out.push(name.replace(/^UEFA\s+/, ""));
  return out;
}

/** Keeps each name only when it points at a single page, so an ambiguous name is never linked. */
function unambiguous(list: LinkTarget[]): LinkTarget[] {
  const hrefs = new Map<string, Set<string>>();
  for (const t of list) {
    const set = hrefs.get(t.name) ?? new Set<string>();
    set.add(t.href);
    hrefs.set(t.name, set);
  }
  const seen = new Set<string>();
  return list.filter((t) => {
    if (NEVER_LINK.has(t.name) || hrefs.get(t.name)!.size > 1 || seen.has(t.name)) return false;
    seen.add(t.name);
    return true;
  });
}

/** Builds the link list from the directories (pure, unit-tested). Competitions come first so they win a clash. */
export function buildLinkTargets(
  teams: { name: string; slug: string }[],
  competitions: { name: string; path: string }[],
): LinkTarget[] {
  const list: LinkTarget[] = [];
  for (const c of competitions)
    for (const name of variants(c.name))
      list.push({ name, href: c.path, kind: "competition", label: c.name });
  for (const t of teams)
    for (const name of variants(t.name))
      list.push({ name, href: `/teams/${t.slug}`, kind: "team", label: t.name });
  return unambiguous(list);
}

/** Link targets for articles. Fails soft: with no data, articles simply get no automatic links. */
export async function fetchLinkTargets(): Promise<LinkTarget[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.targets;
  const competitions = directoryCompetitions().map((c) => ({
    name: c.name,
    path: competitionPath(c),
  }));
  let teams: { name: string; slug: string }[] = [];
  try {
    const { fetchDirectory } = await import("@/lib/teams/directory");
    teams = (await fetchDirectory()).map((t) => ({ name: t.name, slug: t.slug }));
  } catch {
    /* competitions still link */
  }
  const targets = buildLinkTargets(teams, competitions);
  // Without teams (directory unavailable) keep the competition links for two minutes, then try the teams again.
  cache = { at: teams.length ? Date.now() : Date.now() - TTL_MS + RETRY_MS, targets };
  return targets;
}
