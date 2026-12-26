/**
 * Pre-match reference odds from The Odds API (the-odds-api.com, v4). A licensed data API, not a bookmaker website:
 * nothing here reads a bookmaker's consumer pages. The Odds API terms allow showing its data in a website or app,
 * including commercially, but not reselling or redistributing it as a data product.
 *
 * Gates, all required before a single credit is spent:
 *  - ODDS_AUTOMATION_ENABLED=true and ODDS_API_KEY set (the route checks both);
 *  - the bookmaker's domain is approved in bookmaker_odds_permissions (verified licence, written data rights and
 *    every use), the same register the website job uses. A bookmaker the register has not approved is never asked for.
 *
 * Free plan: 500 credits a month. One call costs markets x regions (here 1: the match result for up to 10
 * bookmakers). Three stops keep Puntr inside it (owner, 26 Dec 2026: "ensure that we don't exceed the free tier"):
 *  1. before a run, the provider says how many credits are left (a free call); no answer means no run;
 *  2. every read claims its credit in the database first, at most 14 a day (odds_api_claim), 434 in 31 days;
 *  3. nothing is read once CREDIT_RESERVE credits or fewer are left.
 * The job runs three times a day and reads the leagues whose next match is closest, so a price on a match card is
 * never older than six hours (bookmaker_prices() hides it after that).
 */
import { resolveTeam } from "@/lib/pfie/teams";

import type { OddsStatus } from "./sync";
import { isOddsSource, MARKET_SELECTIONS, type OddsMarket, type ReferencePrice } from "./reference";

/** Puntr competition name (fixtures.competition) to The Odds API sport key. Listed on the-odds-api.com, 18 Dec 2026. */
export const ODDS_API_SPORT_KEYS: Readonly<Record<string, string>> = {
  "Premier League": "soccer_epl",
  "EFL Championship": "soccer_efl_champ",
  "FA Cup": "soccer_fa_cup",
  "EFL Cup": "soccer_england_efl_cup",
  "UEFA Champions League": "soccer_uefa_champs_league",
  "UEFA Europa League": "soccer_uefa_europa_league",
  "UEFA Conference League": "soccer_uefa_europa_conference_league",
  "La Liga": "soccer_spain_la_liga",
  "Serie A": "soccer_italy_serie_a",
  Bundesliga: "soccer_germany_bundesliga",
  "Ligue 1": "soccer_france_ligue_one",
  Eredivisie: "soccer_netherlands_eredivisie",
  "Liga Portugal": "soccer_portugal_primeira_liga",
  "Saudi Pro League": "soccer_saudi_arabia_pro_league",
  "Scottish Premiership": "soccer_spl",
  "Süper Lig": "soccer_turkey_super_league",
  "Belgian Pro League": "soccer_belgium_first_div",
  "Copa del Rey": "soccer_spain_copa_del_rey",
  "Coppa Italia": "soccer_italy_coppa_italia",
  "DFB-Pokal": "soccer_germany_dfb_pokal",
  "Coupe de France": "soccer_france_coupe_de_france",
  "Africa Cup of Nations": "soccer_africa_cup_of_nations",
};

/** The Odds API bookmaker key to the domain used in bookmaker_odds_permissions. */
export const ODDS_API_BOOKMAKERS: Readonly<Record<string, string>> = {
  onexbet: "1xbet.com",
};

/** Approved domains the website job may read: every one except bookmakers whose data comes from The Odds API. */
export function websiteOddsDomains(approved: readonly string[]): string[] {
  const apiOnly = new Set(Object.values(ODDS_API_BOOKMAKERS));
  return approved.filter((d) => !apiOnly.has(d.toLowerCase().replace(/^www\./, "")));
}

export const ODDS_API_SOURCE_URL = "https://the-odds-api.com";
const BASE = "https://api.the-odds-api.com/v4";
const HOUR = 3_600_000;
const REFRESH_EVERY_HOURS = 4;
/** A league is read only when one of its matches starts within this time. One call returns all its matches. */
const LEAGUE_DUE_HOURS = 36;
/** Prices are kept for every match of that league up to this far ahead. */
const HORIZON_HOURS = 7 * 24;
const MIN_LEAD_MINUTES = 30;
const MAX_COMPETITIONS = 5;
export const CREDIT_RESERVE = 50;
export const CREDITS_PER_READ = 1;
/** A kick-off may differ from Puntr's fixture time by this much (late schedule changes, rounding). */
const KICKOFF_TOLERANCE_MS = 3 * HOUR;
const MARGIN: Readonly<Record<OddsMarket, [number, number]>> = {
  "1X2": [1.0, 1.3],
  OU25: [1.0, 1.2],
  BTTS: [1.0, 1.2],
};

export interface OddsApiOutcome {
  name: string;
  price: number;
  point?: number;
}
export interface OddsApiEvent {
  id: string;
  sport_key: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: {
    key: string;
    title: string;
    markets: { key: string; outcomes: OddsApiOutcome[] }[];
  }[];
}

export interface OddsApiResponse {
  events: OddsApiEvent[];
  remaining: number | null;
}

export type OddsApiFetch = (sportKey: string, bookmakers: string[]) => Promise<OddsApiResponse>;

export interface OddsApiFixture {
  id: string;
  competition: string;
  home: string;
  away: string;
  kickoffAt: string;
}

export interface OddsApiDeps {
  fetchOdds: OddsApiFetch;
  /** Credits left on the account, from a call that costs nothing. Null when the provider doesn't say. */
  creditsLeft(): Promise<number | null>;
  /** Claims a read against the daily limit before it is made. False means the limit is reached. */
  claim(scope: string, credits: number): Promise<boolean>;
  upcoming(fromIso: string, toIso: string): Promise<OddsApiFixture[]>;
  statuses(): Promise<OddsStatus[]>;
  authorizedDomains(): Promise<string[]>;
  insert(rows: ReferencePrice[], capturedAt: string): Promise<number>;
  record(
    scope: string,
    ok: boolean,
    error: string | null,
    meta: Record<string, unknown>,
  ): Promise<void>;
  now?: () => Date;
}

export const oddsApiScope = (competition: string) => `oddsapi:${competition}`;

export function oddsApiDue(status: OddsStatus | undefined, now: Date): boolean {
  if (!status?.lastAttemptAt) return true;
  return now.getTime() - Date.parse(status.lastAttemptAt) >= REFRESH_EVERY_HOURS * HOUR;
}

/** Bookmaker keys whose domain the register approves. Empty means nothing may be requested. */
export function approvedBookmakerKeys(allowedDomains: readonly string[]): string[] {
  return Object.entries(ODDS_API_BOOKMAKERS)
    .filter(([, domain]) => isOddsSource(domain, allowedDomains))
    .map(([key]) => key);
}

function marketPlausible(market: OddsMarket, prices: number[]): boolean {
  if (prices.some((p) => !Number.isFinite(p) || p < 1.01 || p > 100)) return false;
  const implied = prices.reduce((sum, p) => sum + 1 / p, 0);
  const [lo, hi] = MARGIN[market];
  return implied >= lo && implied <= hi;
}

/**
 * Turns one event into reference prices for the matching Puntr fixture. Both team names must resolve to the same
 * fixture and the kick-off must be within three hours. A market is kept only when every selection is present and
 * the margin is plausible. Totals are kept only for the 2.5 line.
 */
export function pricesFromEvent(
  event: OddsApiEvent,
  fixtures: readonly OddsApiFixture[],
  allowedKeys: readonly string[],
): ReferencePrice[] {
  const kickoff = Date.parse(event.commence_time);
  const candidates = fixtures.filter(
    (f) => Math.abs(Date.parse(f.kickoffAt) - kickoff) <= KICKOFF_TOLERANCE_MS,
  );
  const fixture = candidates.find((f) => {
    const home = resolveTeam(event.home_team, [f.home, f.away]);
    const away = resolveTeam(event.away_team, [f.home, f.away]);
    return home === f.home && away === f.away;
  });
  if (!fixture) return [];
  const rows: ReferencePrice[] = [];
  for (const bookmaker of event.bookmakers) {
    if (!allowedKeys.includes(bookmaker.key)) continue;
    const domain = ODDS_API_BOOKMAKERS[bookmaker.key];
    if (!domain) continue;
    const sourceUrl = `${ODDS_API_SOURCE_URL}/#event=${encodeURIComponent(event.id)}&bookmaker=${bookmaker.key}`;
    for (const market of bookmaker.markets) {
      let picked: { market: OddsMarket; prices: Record<string, number> } | null = null;
      if (market.key === "h2h") {
        const byName = (name: string) => market.outcomes.find((o) => o.name === name)?.price;
        const prices = {
          home: byName(event.home_team),
          draw: byName("Draw"),
          away: byName(event.away_team),
        };
        if (prices.home && prices.draw && prices.away) {
          picked = { market: "1X2", prices: prices as Record<string, number> };
        }
      } else if (market.key === "totals") {
        const at25 = market.outcomes.filter((o) => o.point === 2.5);
        const over = at25.find((o) => o.name === "Over")?.price;
        const under = at25.find((o) => o.name === "Under")?.price;
        if (over && under) picked = { market: "OU25", prices: { over, under } };
      }
      if (!picked) continue;
      const selections = MARKET_SELECTIONS[picked.market];
      const values = selections.map((s) => picked!.prices[s]!);
      if (!marketPlausible(picked.market, values)) continue;
      selections.forEach((selection, i) =>
        rows.push({
          fixtureId: fixture.id,
          market: picked!.market,
          selection,
          price: Math.round(values[i]! * 100) / 100,
          sourceDomain: domain,
          sourceUrl,
        }),
      );
    }
  }
  return rows;
}

export interface OddsApiReport {
  disabled?: string;
  /** Why the run ended before every league was read. */
  stopped?: "credits_unknown" | "credit_reserve" | "daily_limit";
  competitions: { competition: string; ok: boolean; stored: number; error?: string }[];
  remaining: number | null;
}

const message = (e: unknown) => (e instanceof Error ? e.message.slice(0, 280) : "unexpected error");

export async function runOddsApiSync(deps: OddsApiDeps): Promise<OddsApiReport> {
  const now = deps.now ?? (() => new Date());
  const allowedKeys = approvedBookmakerKeys(await deps.authorizedDomains());
  if (allowedKeys.length === 0) {
    return {
      disabled: "no_odds_api_bookmaker_approved_in_register",
      competitions: [],
      remaining: null,
    };
  }
  const start = now();
  const from = new Date(start.getTime() + MIN_LEAD_MINUTES * 60_000).toISOString();
  const to = new Date(start.getTime() + HORIZON_HOURS * HOUR).toISOString();
  const upcoming = (await deps.upcoming(from, to)).filter(
    (f) => ODDS_API_SPORT_KEYS[f.competition],
  );
  const byCompetition = new Map<string, OddsApiFixture[]>();
  for (const f of upcoming)
    byCompetition.set(f.competition, [...(byCompetition.get(f.competition) ?? []), f]);
  const statuses = new Map((await deps.statuses()).map((s) => [s.scope, s]));
  const soon = start.getTime() + LEAGUE_DUE_HOURS * HOUR;
  const due = [...byCompetition.keys()]
    .filter((c) => Date.parse(byCompetition.get(c)![0]!.kickoffAt) <= soon)
    .filter((c) => oddsApiDue(statuses.get(oddsApiScope(c)), start))
    .sort((a, b) =>
      byCompetition.get(a)![0]!.kickoffAt.localeCompare(byCompetition.get(b)![0]!.kickoffAt),
    )
    .slice(0, MAX_COMPETITIONS);

  const report: OddsApiReport = { competitions: [], remaining: null };
  if (due.length === 0) return report;
  report.remaining = await deps.creditsLeft();
  for (const competition of due) {
    // An unknown number of credits counts as none left: no answer, no read.
    if (report.remaining === null || report.remaining <= CREDIT_RESERVE) {
      report.stopped = report.remaining === null ? "credits_unknown" : "credit_reserve";
      break;
    }
    if (!(await deps.claim(oddsApiScope(competition), CREDITS_PER_READ))) {
      report.stopped = "daily_limit";
      break;
    }
    const scope = oddsApiScope(competition);
    const fixtures = byCompetition.get(competition)!;
    try {
      const { events, remaining } = await deps.fetchOdds(
        ODDS_API_SPORT_KEYS[competition]!,
        allowedKeys,
      );
      report.remaining = remaining;
      const rows = events.flatMap((e) => pricesFromEvent(e, fixtures, allowedKeys));
      const stored = rows.length ? await deps.insert(rows, now().toISOString()) : 0;
      const ok = stored > 0;
      await deps.record(scope, ok, ok ? null : "no price matched a Puntr fixture", {
        source: "the-odds-api",
        events: events.length,
        fixtures: fixtures.length,
        stored,
        remaining,
      });
      report.competitions.push({ competition, ok, stored });
    } catch (error) {
      await deps.record(scope, false, message(error), { source: "the-odds-api" }).catch(() => {});
      report.competitions.push({ competition, ok: false, stored: 0, error: message(error) });
    }
  }
  return report;
}

/** Reads the credit count from the list of sports, which The Odds API does not charge for. */
export function createCreditsLeft(apiKey: string, fetchImpl: typeof fetch = fetch) {
  return async (): Promise<number | null> => {
    const res = await fetchImpl(new URL(`${BASE}/sports`), {
      headers: { accept: "application/json", "x-api-key": apiKey },
    });
    await res.body?.cancel();
    if (!res.ok) throw new Error(`the-odds-api ${res.status}`);
    return creditsFrom(res);
  };
}

function creditsFrom(res: Response): number | null {
  const header = res.headers.get("x-requests-remaining");
  const n = header === null || header.trim() === "" ? NaN : Number(header);
  return Number.isFinite(n) ? n : null;
}

/** Live client. The key is read from the environment by the caller and never logged or stored. */
export function createOddsApiFetch(apiKey: string, fetchImpl: typeof fetch = fetch): OddsApiFetch {
  return async (sportKey, bookmakers) => {
    const url = new URL(`${BASE}/sports/${encodeURIComponent(sportKey)}/odds`);
    url.searchParams.set("bookmakers", bookmakers.join(","));
    url.searchParams.set("markets", "h2h");
    url.searchParams.set("oddsFormat", "decimal");
    url.searchParams.set("dateFormat", "iso");
    // The key goes in the x-api-key header (supported by The Odds API v4), never in the URL.
    const res = await fetchImpl(url, {
      headers: { accept: "application/json", "x-api-key": apiKey },
    });
    if (!res.ok) throw new Error(`the-odds-api ${res.status}`);
    const events = (await res.json()) as OddsApiEvent[];
    return {
      events: Array.isArray(events) ? events : [],
      remaining: creditsFrom(res),
    };
  };
}
