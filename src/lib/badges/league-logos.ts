/**
 * League and cup logos (owner, 19 Dec 2026: "find and apply the official logos for all the leagues we cover").
 *
 * Each covered competition maps to its SofaScore unique-tournament id. The ids were found with Parallel Search on
 * 19 Dec 2026 (each one is the id in the competition's own SofaScore page, sofascore.com/football/tournament/...).
 * The server job (league-logos.server.ts) mirrors SofaScore's copy of the organiser's logo for that id to our own
 * storage (`media/leagues/<key>.<ext>`) and records it in `league_logos`, so visitors' browsers never call SofaScore.
 * A competition with no id here is looked up at run time with Parallel Search, restricted to sofascore.com.
 *
 * Logos are the organisers' trademarks, shown only to identify the competition (see the legal pages).
 * `[attorney review]`: SofaScore's terms on automated access and reuse (same note as team badges).
 */
import type { CompetitionKey } from "@/lib/sports/competitions";

export interface TournamentRef {
  id: number;
  /** The competition's SofaScore page, kept as the logo's source page. */
  page: string;
}

const t = (country: string, slug: string, id: number): TournamentRef => ({
  id,
  page: `https://www.sofascore.com/football/tournament/${country}/${slug}/${id}`,
});

/** SofaScore unique-tournament ids for covered football competitions (found with Parallel Search, 19 Dec 2026). */
export const SOFASCORE_TOURNAMENTS: Readonly<Partial<Record<CompetitionKey, TournamentRef>>> = {
  psl: t("south-africa", "premiership", 358),
  "carling-ko": t("south-africa", "league-cup", 1205),
  nedbank: t("south-africa", "fa-cup", 1020),
  mtn8: t("south-africa", "mtn-8", 1125),
  "sa-championship": t("south-africa", "motsepe-foundation-championship", 1906),
  epl: t("england", "premier-league", 17),
  championship: t("england", "championship", 18),
  facup: t("england", "fa-cup", 19),
  eflcup: t("england", "efl-cup", 21),
  ucl: t("europe", "uefa-champions-league", 7),
  uel: t("europe", "uefa-europa-league", 679),
  uecl: t("europe", "uefa-europa-conference-league", 17015),
  laliga: t("spain", "laliga", 8),
  seriea: t("italy", "serie-a", 23),
  bundesliga: t("germany", "bundesliga", 35),
  ligue1: t("france", "ligue-1", 34),
  eredivisie: t("netherlands", "eredivisie", 37),
  primeira: t("portugal", "liga-portugal-betclic", 238),
  "saudi-pro": t("saudi-arabia", "saudi-pro-league", 955),
  "scottish-prem": t("scotland", "premiership", 36),
  "super-lig": t("turkey", "trendyol-super-lig", 52),
  "belgian-pro": t("belgium", "pro-league", 38),
  "copa-del-rey": t("spain", "copa-del-rey", 329),
  "coppa-italia": t("italy", "coppa-italia", 328),
  "dfb-pokal": t("germany", "dfb-pokal", 217),
  "coupe-de-france": t("france", "coupe-de-france", 335),
  "caf-cl": t("africa", "caf-champions-league", 1054),
  "caf-cc": t("africa", "caf-confederations-cup", 1115),
  afcon: t("africa", "africa-cup-of-nations", 270),
  "wcq-caf": t("africa", "world-championship-qual-caf", 13),
};

/** SofaScore image addresses for a unique tournament, tried in order. */
export function tournamentImageUrls(id: number): string[] {
  return [
    `https://img.sofascore.com/api/v1/unique-tournament/${id}/image`,
    `https://api.sofascore.app/api/v1/unique-tournament/${id}/image`,
  ];
}

const SOFA_TOURNAMENT =
  /^https:\/\/(?:www\.)?sofascore\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:football\/tournament|tournament\/football)\/([a-z0-9-]+)\/([a-z0-9-]+)\/(\d{1,9})\/?$/;

/** Every SofaScore tournament link in search hits: the hit addresses and the links quoted in their excerpts. */
export function tournamentLinks(
  hits: { url: string; excerpt?: string }[],
): { country: string; slug: string; id: number; url: string }[] {
  const out: { country: string; slug: string; id: number; url: string }[] = [];
  const consider = (raw: string) => {
    const url = (raw.split(/[?#]/)[0] ?? "").toLowerCase();
    const m = SOFA_TOURNAMENT.exec(url);
    if (m) out.push({ country: m[1]!, slug: m[2]!, id: Number(m[3]), url });
  };
  for (const h of hits) {
    consider(h.url);
    for (const match of (h.excerpt ?? "").matchAll(
      /https:\/\/(?:www\.)?sofascore\.com\/[^\s)\]]+/g,
    ))
      consider(match[0]);
  }
  return out;
}

/**
 * The SofaScore tournament id for a competition name in Parallel Search hits, or null. A link counts when every
 * meaningful word of its slug appears in the competition name (or the reverse); the id seen most often wins. The page
 * is that tournament's own SofaScore address, as it appeared in the hits.
 */
export function pickTournament(
  hits: { url: string; excerpt?: string }[],
  competitionName: string,
): TournamentRef | null {
  const words = (s: string) =>
    s
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !["the", "league", "cup", "football"].includes(w));
  const name = new Set(words(competitionName));
  const score = new Map<number, number>();
  const pages = new Map<number, string>();
  for (const link of tournamentLinks(hits)) {
    const slug = words(link.slug);
    if (slug.length === 0 || name.size === 0) continue;
    const covered = slug.every((w) => name.has(w)) || [...name].every((w) => slug.includes(w));
    if (!covered) continue;
    score.set(link.id, (score.get(link.id) ?? 0) + 1);
    if (!pages.has(link.id)) pages.set(link.id, link.url);
  }
  const best = [...score.entries()].sort((a, b) => b[1] - a[1])[0];
  return best ? { id: best[0], page: pages.get(best[0])! } : null;
}

export function leagueLogoPath(key: string): string {
  return `leagues/${key.replace(/[^a-z0-9-]/g, "").slice(0, 40) || "league"}.png`;
}
