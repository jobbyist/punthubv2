/**
 * Explicit Polymarket competition allowlist.
 * EFL League One/Two aliases are permitted only when those competitions have canonical
 * PFIE fixtures. Unknown competitions fail closed; PSL is excluded at every layer.
 */
const ELIGIBLE_COMPETITIONS = new Set([
  "epl",
  "premier league",
  "english premier league",
  "ucl",
  "uefa champions league",
  "uel",
  "uefa europa league",
  "uecl",
  "uefa conference league",
  "laliga",
  "la liga",
  "seriea",
  "serie a",
  "bundesliga",
  "ligue1",
  "ligue 1",
  "championship",
  "efl championship",
  "league-one",
  "league one",
  "efl league one",
  "league-two",
  "league two",
  "efl league two",
  "eredivisie",
  "primeira",
  "liga portugal",
  "saudi-pro",
  "saudi pro league",
  "scottish-prem",
  "scottish premiership",
  "super-lig",
  "super lig",
  "belgian-pro",
  "belgian pro league",
  "facup",
  "fa cup",
  "eflcup",
  "efl cup",
  "copa-del-rey",
  "copa del rey",
  "coppa-italia",
  "coppa italia",
  "dfb-pokal",
  "dfb pokal",
  "coupe-de-france",
  "coupe de france",
  "afcon",
  "africa cup of nations",
  "african cup of nations",
  "caf-cl",
  "caf champions league",
  "caf-cc",
  "caf confederation cup",
  "wcq-caf",
  "caf world cup qualifiers",
]);

function normaliseCompetition(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("en-ZA")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "")
    .replace(/\s+/g, " ");
}

export function isPolymarketCompetitionEligible(competition: string): boolean {
  const key = normaliseCompetition(competition);
  if (
    !key ||
    /(^|[^a-z])(psl|betway[- ]premiership|premier[- ]soccer[- ]league)([^a-z]|$)/.test(key)
  ) {
    return false;
  }
  return ELIGIBLE_COMPETITIONS.has(key);
}

export function getPolymarketEligibleCompetitions(): readonly string[] {
  return [...ELIGIBLE_COMPETITIONS];
}
