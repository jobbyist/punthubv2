/**
 * League Directory (/competitions): one SEO page per covered football competition, with the Betway Premiership
 * first. Every list comes from the shared coverage registry (`@/lib/sports/coverage`), so a league added there shows
 * up here too.
 */
import { coveredSoccerCompetitions, type CoverageCompetition } from "@/lib/sports/coverage";
import type { CompetitionKey } from "@/lib/sports/competitions";

/** The league Puntr leads with everywhere (owner, 19 Dec 2026: "Own the Betway Premiership"). */
export const FEATURED_COMPETITION: CompetitionKey = "psl";
export const PSL_NAME = "Betway Premiership";
/** Key of the public, season-long PSL Mini-League (`leagues.public_key`). */
export const PSL_PUBLIC_LEAGUE = "psl-2026-27";
export const SITE_URL = "https://puntr.co.za";
export const DIRECTORY_URL = `${SITE_URL}/competitions`;

/** URL slug for a competition name: lower case, accents dropped, words joined by hyphens ("Süper Lig" -> "super-lig"). */
export function competitionSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The directory list: the featured league first, then the coverage order (launch leagues, then those added since). */
export function directoryCompetitions(now = Date.now()): CoverageCompetition[] {
  const list = coveredSoccerCompetitions(now);
  return [
    ...list.filter((c) => c.key === FEATURED_COMPETITION),
    ...list.filter((c) => c.key !== FEATURED_COMPETITION),
  ];
}

/** Finds a covered competition by its URL slug, or by its key (old or short links such as /competitions/psl). */
export function competitionBySlug(slug: string, now = Date.now()): CoverageCompetition | null {
  const s = slug.toLowerCase();
  return (
    directoryCompetitions(now).find((c) => competitionSlug(c.name) === s || c.key === s) ?? null
  );
}

export function competitionPath(c: { name: string }): string {
  return `/competitions/${competitionSlug(c.name)}`;
}

/** Slug and path of the PSL hub page. */
export const PSL_SLUG = competitionSlug(PSL_NAME);
export const PSL_HUB_PATH = `/competitions/${PSL_SLUG}`;
