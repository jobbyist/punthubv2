/** How PUNT AI researches a question: which sources count, and what it searches for. Pure and tested. */
import type { SearchHit } from "@/lib/content/types";

/** Verified publishers: governing bodies, leagues, official club sites, established news and statistics sites. */
export const PUNT_AI_VERIFIED_DOMAINS = [
  // Governing bodies and leagues
  "fifa.com",
  "uefa.com",
  "cafonline.com",
  "safa.net",
  "psl.co.za",
  "premierleague.com",
  "efl.com",
  "thefa.com",
  "laliga.com",
  "legaseriea.it",
  "bundesliga.com",
  "ligue1.com",
  "mlssoccer.com",
  // Official clubs
  "kaizerchiefs.com",
  "orlandopiratesfc.com",
  "sundownsfc.co.za",
  "arsenal.com",
  "chelseafc.com",
  "liverpoolfc.com",
  "mancity.com",
  "manutd.com",
  "tottenhamhotspur.com",
  "juventus.com",
  "acmilan.com",
  "inter.it",
  "asroma.com",
  "sscnapoli.it",
  "realmadrid.com",
  "fcbarcelona.com",
  "atleticodemadrid.com",
  "fcbayern.com",
  "bvb.de",
  "psg.fr",
  // News
  "bbc.com",
  "bbc.co.uk",
  "reuters.com",
  "apnews.com",
  "theguardian.com",
  "skysports.com",
  "espn.com",
  "espn.co.uk",
  "supersport.com",
  "sabcsport.com",
  "iol.co.za",
  "timeslive.co.za",
  "news24.com",
  "kickoff.com",
  "soccerladuma.co.za",
  "farpost.co.za",
  "goal.com",
  "eurosport.com",
  "nytimes.com",
  "independent.co.uk",
  "aljazeera.com",
  "marca.com",
  "as.com",
  "gazzetta.it",
  "football-italia.net",
  "kicker.de",
  "lequipe.fr",
  "onefootball.com",
  "jpost.com",
  "one.co.il",
  // Statistics and results
  "flashscore.com",
  "flashscore.co.za",
  "sofascore.com",
  "fotmob.com",
  "whoscored.com",
  "fbref.com",
  "transfermarkt.com",
  "soccerway.com",
  "365scores.com",
  "worldfootball.net",
  "besoccer.com",
  "statmuse.com",
] as const;

export const PUNT_AI_MAX_SOURCES = 6;

export function isVerifiedSource(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  // Betting, odds and tipping pages are never evidence, even on a verified publisher.
  if (/(betting|odds|tips?ter|\/tips\b|free-bet|casino)/i.test(parsed.pathname)) return false;
  const host = parsed.hostname.toLowerCase();
  return PUNT_AI_VERIFIED_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

/** Verified hits only, at most two a publisher so one site cannot dominate. */
export function pickSources(hits: SearchHit[]): SearchHit[] {
  const perHost = new Map<string, number>();
  const seen = new Set<string>();
  const out: SearchHit[] = [];
  for (const hit of hits) {
    if (!isVerifiedSource(hit.url) || !hit.excerpt.trim() || seen.has(hit.url)) continue;
    const host = new URL(hit.url).hostname.replace(/^www\./, "");
    const count = perHost.get(host) ?? 0;
    if (count >= 2) continue;
    perHost.set(host, count + 1);
    seen.add(hit.url);
    out.push(hit);
    if (out.length === PUNT_AI_MAX_SOURCES) break;
  }
  return out;
}

/** Questions about how Puntr itself works are answered from the product notes, not the web. */
export function isPuntrProductQuestion(value: string): boolean {
  return /\b(puntr|punt ?points?|units|roi|leaderboard|lock(?:s|ed)? (?:a |my )?picks?|credits|puntr pro|annual pass)\b/i.test(
    value,
  );
}

export type ChatTurn = { question: string; answer: string };

export function researchQueries(input: {
  question: string;
  history: ChatTurn[];
  /** Public fixture facts for teams named in the question, used only to sharpen the search. */
  fixtureHints: string[];
  today: string;
}): string[] {
  const previous = input.history.at(-1)?.question ?? "";
  const followUp =
    input.question.split(/\s+/).length < 7 ||
    /\b(they|them|their|that|this|he|his|she|her|it|the match|the game)\b/i.test(input.question);
  const main = followUp && previous ? `${previous} ${input.question}` : input.question;
  const queries = [main.slice(0, 200)];
  const hint = input.fixtureHints[0];
  queries.push(
    (hint ? `${hint} preview team news form` : `${main} latest ${input.today.slice(0, 7)}`).slice(
      0,
      200,
    ),
  );
  return queries;
}

/** "My team" means the first team the member follows. */
export function resolveMyTeam(question: string, team: string | null): string {
  return team ? question.replace(/\b(my|our) (team|club|side)\b|\bmy span\b/gi, team) : question;
}
