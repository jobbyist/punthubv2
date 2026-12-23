/**
 * ESPN's public scoreboard as a structured PFIE source. It prints every match with a UTC kick-off and a status
 * the API sets itself, so it carries no stale "preview" text. It is one trusted publisher (espn.com): the
 * corroboration rule is unchanged, so a score still needs the official site or a second trusted publisher.
 * Read-only, no key, no personal data. One call per feed per day (a date range is refused with HTTP 400), at most
 * four in flight at once.
 */
import type { CompetitionKey } from "@/lib/sports/competitions";

import { normaliseTeam } from "./teams";
import type { PfieSource, RawObservation } from "./types";

export const ESPN_SOCCER_LEAGUES: Partial<Record<CompetitionKey, string>> = {
  psl: "rsa.1",
  epl: "eng.1",
  championship: "eng.2",
  facup: "eng.fa",
  eflcup: "eng.league_cup",
  ucl: "uefa.champions",
  uel: "uefa.europa",
  uecl: "uefa.europa.conf",
  laliga: "esp.1",
  seriea: "ita.1",
  bundesliga: "ger.1",
  ligue1: "fra.1",
  eredivisie: "ned.1",
  primeira: "por.1",
  "saudi-pro": "ksa.1",
  "sa-championship": "rsa.2",
  "caf-cl": "caf.champions",
  "caf-cc": "caf.confed",
  "scottish-prem": "sco.1",
  "super-lig": "tur.1",
  "belgian-pro": "bel.1",
  "copa-del-rey": "esp.copa_del_rey",
  "coppa-italia": "ita.coppa_italia",
  "dfb-pokal": "ger.dfb_pokal",
  "coupe-de-france": "fra.coupe_de_france",
};

export interface Feed {
  league: string;
  /** Keep only matches with this team (national-team feeds list every country). */
  team?: string;
  /** Women's feeds print the women's team under the country's name; Puntr calls it this. */
  rename?: Record<string, string>;
}

/** Competitions read from several ESPN feeds. Bafana and Banyana fixtures share the "Bafana Bafana friendlies" list. */
export const ESPN_SOCCER_FEEDS: Partial<Record<CompetitionKey, Feed[]>> = {
  "bafana-friendlies": [
    { league: "fifa.friendly", team: "South Africa" },
    {
      league: "fifa.friendly.w",
      team: "South Africa",
      rename: { "South Africa": "Banyana Banyana" },
    },
    {
      league: "fifa.wwcq.ply",
      team: "South Africa",
      rename: { "South Africa": "Banyana Banyana" },
    },
  ],
};

export const espnFeedsFor = (key: CompetitionKey): Feed[] => {
  const league = ESPN_SOCCER_LEAGUES[key];
  return ESPN_SOCCER_FEEDS[key] ?? (league ? [{ league }] : []);
};

type FetchLike = (
  input: string,
  init?: { headers?: Record<string, string>; signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  json(): Promise<unknown>;
}>;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const ymd = (date: Date) => date.toISOString().slice(0, 10).replace(/-/g, "");

const STATUS_LABEL: Record<string, string> = {
  STATUS_FULL_TIME: "Full time (FT)",
  STATUS_FINAL: "Full time (FT)",
  STATUS_FINAL_AET: "Full time after extra time (AET)",
  STATUS_FINAL_PEN: "Full time, decided on penalties",
  STATUS_SCHEDULED: "Scheduled, not started",
  STATUS_POSTPONED: "Postponed",
  STATUS_CANCELED: "Cancelled",
  STATUS_ABANDONED: "Abandoned",
};

/** One line per match; in-play matches are left out so a live score can never be read as final. */
export function espnScoreboardLines(payload: unknown, feed: Omit<Feed, "league"> = {}): string[] {
  if (!isObject(payload) || !Array.isArray(payload["events"])) return [];
  const lines: string[] = [];
  for (const event of payload["events"]) {
    if (!isObject(event) || typeof event["date"] !== "string") continue;
    const competition = Array.isArray(event["competitions"]) ? event["competitions"][0] : null;
    const statusType =
      isObject(event["status"]) && isObject(event["status"]["type"])
        ? event["status"]["type"]
        : null;
    if (!isObject(competition) || !statusType || !Array.isArray(competition["competitors"]))
      continue;
    const label = STATUS_LABEL[String(statusType["name"] ?? "")];
    if (!label) continue;
    const side = (where: string) =>
      competition["competitors"].find((c: unknown) => isObject(c) && c["homeAway"] === where) as
        Record<string, unknown> | undefined;
    const home = side("home");
    const away = side("away");
    const printed = (c?: Record<string, unknown>) =>
      c && isObject(c["team"]) && typeof c["team"]["displayName"] === "string"
        ? c["team"]["displayName"]
        : "";
    if (!printed(home) || !printed(away)) continue;
    if (feed.team && printed(home) !== feed.team && printed(away) !== feed.team) continue;
    const name = (c?: Record<string, unknown>) => feed.rename?.[printed(c)] ?? printed(c);
    const kickoff = new Date(event["date"]);
    if (Number.isNaN(kickoff.getTime())) continue;
    const when = `${kickoff.toISOString().slice(0, 10)} ${kickoff.toISOString().slice(11, 16)} UTC`;
    const finished = statusType["completed"] === true && label.startsWith("Full time");
    const score = (c?: Record<string, unknown>) =>
      c && /^\d+$/.test(String(c["score"] ?? "")) ? String(c["score"]) : null;
    const match =
      finished && score(home) !== null && score(away) !== null
        ? `${name(home)} ${score(home)}-${score(away)} ${name(away)}`
        : `${name(home)} vs ${name(away)}`;
    lines.push(
      `${when} | ${match} | ${finished ? label : label.startsWith("Full time") ? "Status unclear" : label}`,
    );
  }
  return lines;
}

/** ESPN answers one day per call (a date range is refused), so a run reads at most four days. */
export const ESPN_MAX_DAYS = 4;
/** Extra days read for older matches that still have open picks. */
export const ESPN_MAX_TARGET_DAYS = 4;
/** Requests in flight to ESPN at once. */
export const ESPN_CONCURRENCY = 4;

export async function fetchEspnScoreboardSource(
  key: CompetitionKey,
  from: Date,
  to: Date,
  opts: {
    fetch?: FetchLike;
    now?: () => Date;
    kind?: "fixtures" | "results";
    /** Kick-off dates (YYYY-MM-DD) of the matches still waiting for a result; read as well as the recent days. */
    targetDates?: string[];
  } = {},
): Promise<PfieSource | null> {
  const feeds = espnFeedsFor(key);
  if (feeds.length === 0) return null;
  const doFetch = opts.fetch ?? (globalThis.fetch as unknown as FetchLike);
  const DAY = 86_400_000;
  // Results look back from the end of the window; fixtures look forward from its start.
  const start =
    opts.kind === "fixtures"
      ? from.getTime()
      : Math.max(from.getTime(), to.getTime() - (ESPN_MAX_DAYS - 1) * DAY);
  const end =
    opts.kind === "fixtures"
      ? Math.min(to.getTime(), from.getTime() + (ESPN_MAX_DAYS - 1) * DAY)
      : to.getTime();
  const window: string[] = [];
  for (
    let t = Date.parse(new Date(start).toISOString().slice(0, 10));
    t <= end && window.length < ESPN_MAX_DAYS;
    t += DAY
  ) {
    window.push(ymd(new Date(t)));
  }
  // An older match with picks still open is read on its own day, or it could never settle from the feed.
  const targets = (opts.targetDates ?? [])
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .map((d) => d.replace(/-/g, ""))
    .filter((d) => !window.includes(d))
    .sort()
    .reverse()
    .slice(0, ESPN_MAX_TARGET_DAYS);
  const days = [...targets.reverse(), ...window];
  const urlFor = (league: string, day: string) =>
    `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard?dates=${day}`;
  const read = async (feed: Feed, day: string): Promise<string[]> => {
    try {
      const response = await doFetch(urlFor(feed.league, day), {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      return response.ok ? espnScoreboardLines(await response.json(), feed) : [];
    } catch (error) {
      console.warn(
        "pfie-espn-scoreboard-failed",
        JSON.stringify({
          key,
          day,
          league: feed.league,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      return [];
    }
  };
  // At most ESPN_CONCURRENCY requests at once: a burst could be rate-limited, and a refused day looks like an empty one.
  const jobs = feeds.flatMap((feed) => days.map((day) => () => read(feed, day)));
  const results: string[][] = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(ESPN_CONCURRENCY, jobs.length) }, async () => {
      while (next < jobs.length) {
        const i = next++;
        results[i] = await jobs[i]!();
      }
    }),
  );
  const lines = [...new Set(results.flat())];
  if (lines.length === 0) return null;
  return {
    index: 0,
    // The text covers every day read; the URL says so (ESPN serves one day per request).
    url: `${urlFor(feeds[0]!.league, days[days.length - 1]!)}#days=${days.join(",")}${feeds.length > 1 ? `&leagues=${feeds.map((f) => f.league).join(",")}` : ""}`,
    domain: "espn.com",
    tier: "trusted",
    text: [
      "# ESPN scoreboard. Kick-off times are UTC.",
      "Kick-off | Match | Status",
      ...lines,
    ].join("\n"),
    retrievedAt: (opts.now ?? (() => new Date()))().toISOString(),
    via: "api",
  };
}

/**
 * Code-level check that the feed itself prints this final: a full-time line with both clubs (same normalised
 * identity) and the exact score in home-away order. The model's reading of the feed is not trusted on its own.
 */
export function scoreboardPrintsFinal(
  text: string,
  home: string,
  away: string,
  homeScore: number,
  awayScore: number,
): boolean {
  const line = /\|\s*(.+?)\s+(\d+)-(\d+)\s+(.+?)\s*\|\s*Full time/;
  return text.split("\n").some((row) => {
    const m = line.exec(row);
    return (
      !!m &&
      Number(m[2]) === homeScore &&
      Number(m[3]) === awayScore &&
      normaliseTeam(m[1]!) === normaliseTeam(home) &&
      normaliseTeam(m[4]!) === normaliseTeam(away)
    );
  });
}

/**
 * Finals read straight from the scoreboard text, in code, with no model in between. Each full-time line becomes one
 * observation quoting that exact line, so `validateObservations` and `scoreboardPrintsFinal` check it like any other
 * page. Lines that are not a final (scheduled, postponed, status unclear) are left out: this path only settles.
 */
export function espnFinalObservations(source: PfieSource): RawObservation[] {
  const line =
    /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) UTC \| (.+?) (\d+)-(\d+) (.+?) \| (Full time.*)$/;
  const out: RawObservation[] = [];
  for (const row of source.text.split("\n")) {
    const m = line.exec(row.trim());
    if (!m) continue;
    out.push({
      source: source.index,
      home: m[3]!,
      away: m[6]!,
      date: m[1]!,
      time: m[2]!,
      tz: "UTC",
      status: "finished",
      homeScore: Number(m[4]),
      awayScore: Number(m[5]),
      quote: row.trim(),
    });
  }
  return out;
}

/** Hours after the scheduled kick-off before the feed alone may call a match off (owner, 23 Dec 2026). */
export const FEED_OFF_AFTER_HOURS = 3;

export interface FeedNotPlayed {
  home: string;
  away: string;
  date: string;
  status: "postponed" | "cancelled" | "abandoned";
}

/**
 * Matches the scoreboard prints as postponed, cancelled or abandoned. Read in code, line by line, like the finals.
 * A pairing the same board also prints as a final is left out: that is a contradiction, not a postponement.
 */
export function espnNotPlayed(source: Pick<PfieSource, "text">): FeedNotPlayed[] {
  const line =
    /^(\d{4}-\d{2}-\d{2}) \d{2}:\d{2} UTC \| (.+?) vs (.+?) \| (Postponed|Cancelled|Abandoned)$/;
  const key = (home: string, away: string) => `${normaliseTeam(home)}|${normaliseTeam(away)}`;
  const played = new Set(
    espnFinalObservations({ ...source, index: 0 } as PfieSource).map((o) => key(o.home, o.away)),
  );
  const out: FeedNotPlayed[] = [];
  for (const row of source.text.split("\n")) {
    const m = line.exec(row.trim());
    if (!m || played.has(key(m[2]!, m[3]!))) continue;
    out.push({
      date: m[1]!,
      home: m[2]!,
      away: m[3]!,
      status: m[4]!.toLowerCase() as FeedNotPlayed["status"],
    });
  }
  return out;
}
