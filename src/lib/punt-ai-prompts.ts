/** Builds each member's PUNT AI prompt cards from their own Puntr data. Pure, so it can be tested. */

export type PromptFixture = {
  id: string;
  home: string;
  away: string;
  competition: string;
  kickoffAt: string;
};

export type SettledPick = { market: string; result: string; units: number; settledAt: string };

export type RecordSummary = {
  settled: number;
  wins: number;
  winRate: number;
  units: number;
};

export type MarketSummary = RecordSummary & { market: string };

/** Questions PUNT AI answers. Their text names public teams and fixtures only. */
export type AskPrompt = {
  id: string;
  kind: "ask";
  key:
    | "myPickMatch"
    | "teamMatch"
    | "teamNews"
    | "teamTable"
    | "popularMatch"
    | "nextMatch"
    | "howLock";
  params: Record<string, string>;
};

/** "Your numbers" cards: worked out on Puntr's server and never sent to an AI provider. */
export type InsightPrompt =
  | { id: string; kind: "insight"; key: "form"; data: RecordSummary }
  | { id: string; kind: "insight"; key: "markets"; data: MarketSummary[] }
  | { id: string; kind: "insight"; key: "openPicks"; data: PromptFixture[] };

export type PuntAiPrompt = AskPrompt | InsightPrompt;

export const PUNT_AI_PROMPT_LIMIT = 6;

const norm = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\b(fc|afc|cf)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

export function sameTeam(a: string, b: string): boolean {
  return norm(a) === norm(b);
}

export function summarise(picks: SettledPick[]): RecordSummary {
  const decided = picks.filter((p) => p.result === "won" || p.result === "lost");
  const wins = decided.filter((p) => p.result === "won").length;
  return {
    settled: decided.length,
    wins,
    winRate: decided.length ? Math.round((wins / decided.length) * 100) : 0,
    units: Math.round(picks.reduce((sum, p) => sum + p.units, 0) * 100) / 100,
  };
}

export function summariseMarkets(picks: SettledPick[]): MarketSummary[] {
  const markets = new Map<string, SettledPick[]>();
  for (const pick of picks) markets.set(pick.market, [...(markets.get(pick.market) ?? []), pick]);
  return [...markets]
    .map(([market, rows]) => ({ market, ...summarise(rows) }))
    .filter((row) => row.settled > 0)
    .sort((a, b) => b.settled - a.settled);
}

export function buildPuntAiPrompts(input: {
  teams: string[];
  /** Upcoming scheduled football fixtures, soonest first. */
  fixtures: PromptFixture[];
  /** Fixtures the member has picked that have not kicked off. */
  openPicks: PromptFixture[];
  /** The member's settled picks. */
  settled: SettledPick[];
  /** Upcoming fixtures with the most picks on Puntr (counts only). */
  popular: PromptFixture[];
  now: Date;
}): PuntAiPrompt[] {
  const insights: InsightPrompt[] = [];
  const since = input.now.getTime() - 30 * 86_400_000;
  const recent = input.settled.filter((p) => Date.parse(p.settledAt) >= since);
  if (summarise(recent).settled > 0)
    insights.push({ id: "form", kind: "insight", key: "form", data: summarise(recent) });
  const markets = summariseMarkets(input.settled);
  if (markets.length && summarise(input.settled).settled >= 3)
    insights.push({ id: "markets", kind: "insight", key: "markets", data: markets });
  if (input.openPicks.length)
    insights.push({
      id: "openPicks",
      kind: "insight",
      key: "openPicks",
      data: input.openPicks.slice(0, 5),
    });

  const asks: AskPrompt[] = [];
  const used = new Set<string>();
  const match = (key: AskPrompt["key"], f: PromptFixture) => {
    if (used.has(f.id)) return;
    used.add(f.id);
    asks.push({ id: `${key}:${f.id}`, kind: "ask", key, params: { home: f.home, away: f.away } });
  };
  const next = input.openPicks[0];
  if (next) match("myPickMatch", next);
  const teams = input.teams.slice(0, 3);
  teams.forEach((team, index) => {
    const fixture = input.fixtures.find((f) => sameTeam(f.home, team) || sameTeam(f.away, team));
    if (fixture && index < 2) match("teamMatch", fixture);
    if (index === 0)
      asks.push({ id: `news:${team}`, kind: "ask", key: "teamNews", params: { team } });
    if (index === (teams.length > 1 ? 1 : 0))
      asks.push({ id: `table:${team}`, kind: "ask", key: "teamTable", params: { team } });
  });
  for (const f of input.popular.slice(0, 2)) match("popularMatch", f);
  for (const f of input.fixtures.slice(0, 4)) {
    if (asks.length >= 4) break;
    match("nextMatch", f);
  }
  if (!input.settled.length && !input.openPicks.length)
    asks.splice(2, 0, { id: "howLock", kind: "ask", key: "howLock", params: {} });

  const shownInsights = insights.slice(0, 2);
  return [...asks.slice(0, PUNT_AI_PROMPT_LIMIT - shownInsights.length), ...shownInsights];
}

/** Fixtures whose team the question names, so their data leads the context PUNT AI reads. */
export function teamsNamedIn(message: string, teams: string[]): string[] {
  const text = ` ${norm(message)} `;
  return [...new Set(teams)].filter((team) => {
    const name = norm(team);
    return name.length > 2 && text.includes(name);
  });
}
