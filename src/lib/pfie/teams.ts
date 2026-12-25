/**
 * Team names across sources. "Man City", "Manchester City FC" and "Manchester City" are one club; "Milan" alone
 * could be two. Names are compared after normalising, and a short name is accepted only when it points at exactly
 * one known team in the same competition. Anything ambiguous is rejected, never guessed.
 */

const DROP_TOKENS = new Set(["fc", "afc", "cf", "sc", "ac", "the", "club", "football"]);

/** Common short forms, applied to the normalised name. Left side must already be normalised. */
const ALIASES: Record<string, string> = {
  "man city": "manchester city",
  "man utd": "manchester united",
  "manchester utd": "manchester united",
  "man united": "manchester united",
  spurs: "tottenham hotspur",
  tottenham: "tottenham hotspur",
  wolves: "wolverhampton wanderers",
  "nottm forest": "nottingham forest",
  "nott m forest": "nottingham forest",
  hsv: "hamburger sv",
  hamburg: "hamburger sv",
  // ESPN's standings feed (19 Dec 2026).
  "hamburg sv": "hamburger sv",
  "cd nacional": "nacional madeira",
  cologne: "koln",
  // Atlético Petróleos de Luanda: the CAF fixture list said "Petro Atlético", ESPN and results say "Petro de Luanda"
  // (ES Tunis v Petro, 18 Dec 2026, stored twice and left open under the first name).
  "petro atletico": "petro de luanda",
  "atletico petroleos de luanda": "petro de luanda",
  "petro luanda": "petro de luanda",
  newcastle: "newcastle united",
  "west ham": "west ham united",
  qpr: "queens park rangers",
  "sheffield utd": "sheffield united",
  "sheffield wed": "sheffield wednesday",
  birmingham: "birmingham city",
  "west brom": "west bromwich albion",
  "west bromwich": "west bromwich albion",
  blackburn: "blackburn rovers",
  swansea: "swansea city",
  stoke: "stoke city",
  norwich: "norwich city",
  bolton: "bolton wanderers",
  derby: "derby county",
  preston: "preston north end",
  cardiff: "cardiff city",
  brighton: "brighton and hove albion",
  psg: "paris saint germain",
  "paris sg": "paris saint germain",
  bayern: "bayern munich",
  "bayern munchen": "bayern munich",
  "1o de agosto": "primeiro de agosto",
  sfaxien: "cs sfaxien",
  // Stored twice in December 2026, which left picks open on the row that never got the result.
  "cs sfaxien tunisia": "cs sfaxien",
  "erzurum bb": "erzurumspor",
  "mas de fes": "maghreb fes",
  "mas fes": "maghreb fes",
  // The women's national team is listed as "Banyana Banyana"; international sites print "South Africa Women" or
  // "South Africa W". Plain "South Africa" stays the men's team.
  "south africa women": "banyana banyana",
  "south africa w": "banyana banyana",
  "south african women": "banyana banyana",
  "sasol banyana banyana": "banyana banyana",
  "bayer 04 leverkusen": "bayer leverkusen",
  "stade rennais": "rennes",
  lille: "lille osc",
  losc: "lille osc",
  "olympique lyonnais": "olympique lyon",
  leverkusen: "bayer leverkusen",
  linz: "lask",
  "lask linz": "lask",
  psv: "psv eindhoven",
  // "PSV Eindhoven" loses its uppercase "PSV" prefix to the table-code stripping above, leaving "eindhoven".
  eindhoven: "psv eindhoven",
  "slavia praha": "slavia prague",
  "slovan bratisl": "slovan bratislava",
  inter: "inter milan",
  internazionale: "inter milan",
  atletico: "atletico madrid",
  "atletico de madrid": "atletico madrid",
  barca: "barcelona",
  "deportivo alaves": "alaves",
  // UEFA Conference League participant labels reconciled from the existing fixture corpus.
  hearts: "heart of midlothian",
  agf: "aarhus",
  "agf aarhus": "aarhus",
  kopenhagen: "copenhagen",
  "zska sofia": "cska sofia",
  paphos: "pafos",
  "st truiden": "sint truidense",
  // "ST St.Truiden": the dot is removed without a space once the "ST" table code is stripped.
  sttruiden: "sint truidense",
  "sint truiden": "sint truidense",
  "sint truidense vv": "sint truidense",
  "l red imps": "lincoln red imps",
  "univ craiova": "universitatea craiova",
  "cs universitatea craiova": "universitatea craiova",
  "inter club d escaldes": "inter escaldes",
  // "club" is dropped before this lookup, so the same label arrives as "inter d escaldes".
  "inter d escaldes": "inter escaldes",
  "roter stern belgrad": "crvena zvezda",
  // English name: two PFIE fixtures for one Conference League match on 17 Dec 2026 used both names. Not plain
  // "Red Star": that is also Red Star FC of Paris, who play in the Coupe de France.
  "red star belgrade": "crvena zvezda",
  // ESPN prints the Danish name.
  kobenhavn: "copenhagen",
  "fc iberia 1999 tiflis": "iberia tbilisi",
  "iberia 1999 tiflis": "iberia tbilisi",
  kairat: "kairat almaty",
  "vv sint truiden": "sint truidense",
  "fk kairat": "kairat almaty",
  "iberia 1999": "iberia tbilisi",
  "borac banja luka": "borac",

  // LaLiga publishers abbreviate these clubs differently; signatures must resolve to one canonical identity.
  athletic: "athletic bilbao",
  "espanyol barcelona": "espanyol",
  "rcd espanyol de barcelona": "espanyol",
  "espanyol de barcelona": "espanyol",
  "rc deportivo": "deportivo la coruna",
  "r racing club": "racing santander",
  "r racing": "racing santander",
  "racing strasbourg": "strasbourg",
  celta: "celta vigo",
  "ca osasuna": "osasuna",
  "levante ud": "levante",
  depor: "deportivo la coruna",
  // ESPN and others print plain "Deportivo"; Alavés is never called that (its alias is "deportivo alaves").
  deportivo: "deportivo la coruna",
  "fsv mainz 05": "mainz 05",
  mainz: "mainz 05",
  "deportivo a coruna": "deportivo la coruna",
  sundowns: "mamelodi sundowns",
  pirates: "orlando pirates",
  chiefs: "kaizer chiefs",
  arrows: "golden arrows",
  "lamontville golden arrows": "golden arrows",
  gallants: "marumo gallants",
  usuthu: "amazulu",
  "far rabat": "royal armed forces",
  "as far rabat": "royal armed forces",
  "far de rabat": "royal armed forces",
  "1 de agosto": "primeiro de agosto",
  "black bulls maputo": "black bulls",
  "associacao black bulls": "black bulls",
  // "Sporting" alone is a generic word: without this the stored fixture label could never be corroborated.
  sporting: "sporting cp",
  "sporting clube de portugal": "sporting cp",
  "sporting lisboa": "sporting cp",
  "sporting lisbon": "sporting cp",
  "al qadisiyah": "al qadsiah",
  "al qadisiya": "al qadsiah",
  "al hazm": "al hazem",
  "sportif sfaxien": "cs sfaxien",
  // Duplicate fixtures found on 12 Dec 2026 under spellings not yet listed above (owner-approved fix).
  // "AS FAR" loses its "AS" prefix as a publisher code, leaving "far".
  far: "royal armed forces",
  "ahli tripoli": "al ahli tripoli",
  "al ahly tripoli": "al ahli tripoli",
  // AS Douanes of Mauritania, also printed "AC Douane": their 6-0 loss at CR Belouizdad (1 Dec 2026) was stored twice.
  douane: "douanes",
  "stade brestois 29": "brest",
  "stade brestois": "brest",
  "hapoel be er sheva": "hapoel beer sheva",
  "bafana bafana": "south africa",
  // Congo and DR Congo are two countries.
  "congo dr": "dr congo",
  "democratic republic of congo": "dr congo",
  // Duplicate fixtures found on 19 Dec 2026. "AS FAR" style codes aside, "AZ Alkmaar" loses its uppercase "AZ" prefix
  // (publisher-code stripping above) and becomes "alkmaar", so plain "AZ" must land on the same identity. Plain "AZ"
  // had left Excelsior v AZ open next to the settled Excelsior v AZ Alkmaar, and settlement reported an ambiguous name.
  az: "alkmaar",
  "dundee utd": "dundee united",
  // Belgian clubs: Polymarket prints the full names, the fixture list prints short ones (23 Dec 2026). "Club Brugge"
  // and "Cercle Brugge" are two clubs and must never share an entry.
  "oud heverlee leuven": "leuven",
  "royal charleroi": "charleroi",
  "sporting charleroi": "charleroi",
  "waasland beveren": "beveren",
  "racing genk": "genk",
  "royal antwerp": "antwerp",
  "st truidense": "sint truidense",
  "st truidense vv": "sint truidense",
  "cercle brugge ksv": "cercle brugge",
  // Union Saint-Gilloise: Standard Liege v Union (26 Dec 2026) was stored twice under two spellings.
  "royale union saint gilloise": "union st gilloise",
  "royale union st gilloise": "union st gilloise",
  "r union saint gilloise": "union st gilloise",
  "union saint gilloise": "union st gilloise",
  "union stgilloise": "union st gilloise",
  "union sg": "union st gilloise",
  // N.E.C. and N.E.C. Nijmegen: Ararat-Armenia v N.E.C. was stored twice (10 Dec 2026).
  "nec nijmegen": "nec",
};

export function normaliseTeam(name: string): string {
  // Some publisher tables prefix clubs with a three-letter code (e.g. RAC R. Racing Club or ATM Atlético de Madrid).
  // Strip an uppercase code before canonicalizing so those rows match publishers that omit the code.
  const trimmed = name.trim();
  // RC is part of the official club name in "RC Deportivo", not a publisher table code.
  const isFarRabat = /^(?:AS\s+)?FAR\s+RABAT$/i.test(trimmed);
  // "DR" is part of the country's name: without it DR Congo and Congo would be one team.
  const isDrCongo = /^DR\s+Congo$/i.test(trimmed);
  const withoutCode =
    trimmed === "RC Deportivo" || isFarRabat || isDrCongo
      ? trimmed
      : trimmed.replace(/^[A-Z]{2,4}\s+/, "");
  // German clubs carry a numbered prefix ("1. FC Köln", "1. FSV Mainz 05") that most publishers drop.
  const withoutNumberedFcPrefix = withoutCode
    .replace(/^1\.\s*FC\s+/i, "")
    .replace(/^1\.\s*(?=[A-Za-z])/, "");
  // Trade-mark and similar symbols ("Banyana Banyana®") are not part of a name. Remove them before NFKD, which
  // would otherwise turn ™ into the letters "TM" and ℠ into "SM".
  const rawBase = withoutNumberedFcPrefix
    .replace(/[\u00AE\u2122\u00A9\u2120\u2117\u2020\u2021\u00B0*]/gu, "")
    // Letters NFKD does not split into a base letter ("Bodø/Glimt", "København") would otherwise be dropped.
    .replace(/[øØ]/g, "o")
    .replace(/[æÆ]/g, "ae")
    .replace(/ß/g, "ss")
    .replace(/[łŁ]/g, "l")
    .replace(/[đĐ]/g, "d")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
  // "Paris FC" is a distinct Ligue 1 club. Dropping the FC suffix collapses it to the ambiguous name "Paris"
  // and can collide with Paris Saint-Germain in publisher result tables.
  if (rawBase === "paris fc" || rawBase === "paris football club") return "paris fc";
  const base = rawBase
    .split(/\s+/)
    .filter((t) => t && !DROP_TOKENS.has(t))
    .join(" ");
  return ALIASES[base] ?? base;
}

/**
 * The official LaLiga table prints a three-letter crest code before each club ("ATM Atlético de Madrid",
 * "RAC R. Racing Club"). Matching already ignores it; this keeps it out of what members see. Only La Liga:
 * elsewhere three capitals are part of the name (AEK Athens, PSV Eindhoven, KAA Gent).
 */
export function displayTeamName(competition: string, team: string): string {
  if (competition !== "La Liga") return team;
  return team.replace(/^[A-Z]{3}\s+(?=\S)/, "").trim() || team;
}

export function teamSlug(name: string): string {
  return normaliseTeam(name).replace(/ /g, "-");
}

/** Generic one-word labels are not safe to introduce as new canonical teams. */
export function isGenericTeamName(name: string): boolean {
  const value = normaliseTeam(name);
  return !value || GENERIC.has(value);
}

function isSubset(small: string[], large: Set<string>): boolean {
  return small.every((t) => large.has(t));
}

/**
 * Teams whose whole name also sits inside another team's name in the same competition, with the words that mark the
 * other team. "Dundee" had been read as "Dundee United" whenever Dundee was not yet in the fixture list, which stored
 * Dundee v St Mirren (26 Dec 2026) and Rangers v Dundee (30 Dec) under the wrong club. "Club Brugge" (compared as
 * "brugge") was read as "Cercle Brugge" the same way, and Inter's Serie A matches were stored under "Milan" (22 Nov 2026
 * to 6 Jan 2027). Longer spellings of the team itself, such as "Club Brugge KV", still match.
 */
const OTHER_CLUB_WORDS: Readonly<Record<string, readonly string[]>> = {
  dundee: ["united"],
  brugge: ["cercle"],
  milan: ["inter"],
  // Al Ahly of Cairo and Al Ahli of Tripoli are both in the CAF Confederation Cup.
  "al ahly": ["tripoli"],
  ahly: ["tripoli"],
  // Some sites print the city after the other three Riyadh clubs ("Al Shabab Riyadh").
  "al riyadh": ["hilal", "nassr", "shabab"],
  marseille: ["endoume"],
  rouen: ["quevilly"],
  guinea: ["bissau", "equatorial", "eq"],
  sudan: ["south"],
  congo: ["dr"],
};

/**
 * Finds which known team a name refers to. Exact match after normalising wins. Otherwise a name whose words are all
 * contained in exactly one known team (or the reverse) matches that team, unless the longer name is another club
 * (OTHER_CLUB_WORDS). Returns "ambiguous" when two or more teams fit, and null when none does.
 */
export function resolveTeam(name: string, known: readonly string[]): string | "ambiguous" | null {
  const rawName = name.trim().toLocaleLowerCase();
  const exactRaw = known.find((team) => team.trim().toLocaleLowerCase() === rawName);
  if (exactRaw) return exactRaw;

  const n = normaliseTeam(name);
  if (!n || GENERIC.has(n)) return null;
  const exact = known.find((k) => normaliseTeam(k) === n);
  if (exact) return exact;
  const tokens = n.split(" ");
  const matches = known.filter((k) => {
    const kt = normaliseTeam(k).split(" ");
    const [small, large] = tokens.length <= kt.length ? [tokens, kt] : [kt, tokens];
    // A one-word match must be a real word, not "city" or "united".
    if (small.length === 1 && (small[0]!.length < 4 || GENERIC.has(small[0]!))) return false;
    if (OTHER_CLUB_WORDS[small.join(" ")]?.some((word) => large.includes(word))) return false;
    return isSubset(small, new Set(large));
  });
  if (matches.length === 1) return matches[0]!;
  return matches.length > 1 ? "ambiguous" : null;
}

const GENERIC = new Set([
  "city",
  "united",
  "town",
  "rovers",
  "athletic",
  "real",
  "sporting",
  "wanderers",
  "stars",
  "paris",
]);
