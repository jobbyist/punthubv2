import { competitions } from "@/lib/sports/competitions";

/**
 * Each competition has a short monogram (the fallback) and, where we hold one, its league logo in
 * public/leagues/<key>.webp (28 Nov 2026). League logos are the organisers' trademarks, shown only to identify the
 * competition; the trademark notice is carried by the legal pages (see docs/legal-changelog.md). Tones use existing
 * brand tokens only.
 */
export type CompetitionTone = "ink" | "primary" | "soft";

const SHORT: Record<string, string> = {
  psl: "PSL",
  epl: "EPL",
  ucl: "UCL",
  uel: "UEL",
  uecl: "UECL",
  laliga: "LIGA",
  seriea: "SA",
  bundesliga: "BUN",
  ligue1: "L1",
  facup: "FAC",
  eflcup: "EFL",
  championship: "CHA",
  eredivisie: "ERE",
  primeira: "POR",
  "saudi-pro": "SPL",
  "scottish-prem": "SPFL",
  "super-lig": "TSL",
  "belgian-pro": "JPL",
  "copa-del-rey": "CDR",
  "coppa-italia": "CI",
  "dfb-pokal": "DFB",
  "coupe-de-france": "CDF",
  nedbank: "NED",
  mtn8: "MTN8",
  "carling-ko": "CKO",
  "sa-championship": "MFC",
  "caf-cl": "CAF",
  "caf-cc": "CAFCC",
  afcon: "AFCON",
  "wcq-caf": "WCQ",
  "bafana-friendlies": "RSA",
  urc: "URC",
  "springbok-tests": "BOKS",
};

const TONE: Record<string, CompetitionTone> = {
  psl: "primary",
  nedbank: "primary",
  mtn8: "primary",
  "carling-ko": "primary",
  "sa-championship": "primary",
  "bafana-friendlies": "primary",
  afcon: "primary",
  "wcq-caf": "primary",
  ucl: "ink",
  uel: "ink",
  uecl: "ink",
  "caf-cl": "ink",
  "caf-cc": "ink",
};

/** Competitions with a bundled logo file at /leagues/<key>.webp. Anything else keeps the monogram. */
const LOGO_KEYS = new Set([
  "psl",
  "epl",
  "championship",
  "facup",
  "eflcup",
  "ucl",
  "uel",
  "uecl",
  "laliga",
  "seriea",
  "bundesliga",
  "ligue1",
  "eredivisie",
  "primeira",
  "saudi-pro",
  "caf-cl",
  "caf-cc",
  "afcon",
]);

export type CompetitionRegion = "sa" | "england" | "europe" | "africa" | "world";

const REGION: Record<string, CompetitionRegion> = {
  psl: "sa",
  nedbank: "sa",
  mtn8: "sa",
  "carling-ko": "sa",
  "sa-championship": "sa",
  "bafana-friendlies": "sa",
  epl: "england",
  championship: "england",
  facup: "england",
  eflcup: "england",
  ucl: "europe",
  uel: "europe",
  uecl: "europe",
  laliga: "europe",
  seriea: "europe",
  bundesliga: "europe",
  ligue1: "europe",
  eredivisie: "europe",
  primeira: "europe",
  "scottish-prem": "europe",
  "super-lig": "europe",
  "belgian-pro": "europe",
  "copa-del-rey": "europe",
  "coppa-italia": "europe",
  "dfb-pokal": "europe",
  "coupe-de-france": "europe",
  "caf-cl": "africa",
  "caf-cc": "africa",
  afcon: "africa",
  "wcq-caf": "africa",
};

export const REGIONS: CompetitionRegion[] = ["sa", "england", "europe", "africa", "world"];

export interface CompetitionMeta {
  key: string | null;
  short: string;
  tone: CompetitionTone;
  region: CompetitionRegion;
  /** Path of the bundled league logo, or null when there is none (the monogram is shown). */
  logo: string | null;
}

export function competitionMeta(name: string): CompetitionMeta {
  const c = competitions.find((x) => x.name === name);
  if (c)
    return {
      key: c.key,
      short: SHORT[c.key] ?? initials(name),
      tone: TONE[c.key] ?? "soft",
      region: REGION[c.key] ?? "world",
      logo: LOGO_KEYS.has(c.key) ? `/leagues/${c.key}.webp` : null,
    };
  return { key: null, short: initials(name), tone: "soft", region: "world", logo: null };
}

function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w));
  return (
    words
      .slice(0, 3)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "?"
  );
}

/** Competitions PFIE fetches (kept equal to the keys of PFIE_SOURCES by a test), in display order. */
export const TRACKED_COMPETITIONS = [
  "psl",
  "carling-ko",
  "nedbank",
  "sa-championship",
  "bafana-friendlies",
  "epl",
  "championship",
  "facup",
  "eflcup",
  "ucl",
  "uel",
  "uecl",
  "laliga",
  "seriea",
  "bundesliga",
  "ligue1",
  "eredivisie",
  "primeira",
  "scottish-prem",
  "super-lig",
  "belgian-pro",
  "copa-del-rey",
  "coppa-italia",
  "dfb-pokal",
  "coupe-de-france",
  "caf-cl",
  "caf-cc",
  "afcon",
  "saudi-pro",
] as const;
