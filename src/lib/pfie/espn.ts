/**
 * ESPN's public scoreboard as a structured PFIE source. It prints every match with a UTC kick-off and a status
 * the API sets itself, so it carries no stale "preview" text. It is one trusted publisher (espn.com): the
 * corroboration rule is unchanged, so a score still needs the official site or a second trusted publisher.
 * Read-only, no key, no personal data. One call per day; a date range is refused with HTTP 400.
 */
import type { CompetitionKey } from "@/lib/sports/competitions";

import { normaliseTeam } from "./teams";
import type { PfieSource } from "./types";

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
};

type FetchLike = (input: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{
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
export function espnScoreboardLines(payload: unknown): string[] {
  if (!isObject(payload) || !Array.isArray(payload["events"])) return [];
  const lines: string[] = [];
  for (const event of payload["events"]) {
    if (!isObject(event) || typeof event["date"] !== "string") continue;
    const competition = Array.isArray(event["competitions"]) ? event["competitions"][0] : null;
    const statusType = isObject(event["status"]) && isObject(event["status"]["type"]) ? event["status"]["type"] : null;
    if (!isObject(competition) || !statusType || !Array.isArray(competition["competitors"])) continue;
    const label = STATUS_LABEL[String(statusType["name"] ?? "")];
    if (!label) continue;
    const side = (where: string) =>
      competition["competitors"].find((c: unknown) => isObject(c) && c["homeAway"] === where) as
        | Record<string, unknown>
        | undefined;
    const home = side("home");
    const away = side("away");
    const name = (c?: Record<string, unknown>) =>
      c && isObject(c["team"]) && typeof c["team"]["displayName"] === "string" ? c["team"]["displayName"] : "";
    if (!name(home) || !name(away)) continue;
    const kickoff = new Date(event["date"]);
    if (Number.isNaN(kickoff.getTime())) continue;
    const when = `${kickoff.toISOString().slice(0, 10)} ${kickoff.toISOString().slice(11, 16)} UTC`;
    const finished = statusType["completed"] === true && label.startsWith("Full time");
    const score = (c?: Record<string, unknown>) => (c && /^\d+$/.test(String(c["score"] ?? "")) ? String(c["score"]) : null);
    const match =
      finished && score(home) !== null && score(away) !== null
        ? `${name(home)} ${score(home)}-${score(away)} ${name(away)}`
        : `${name(home)} vs ${name(away)}`;
    lines.push(`${when} | ${match} | ${finished ? label : label.startsWith("Full time") ? "Status unclear" : label}`);
  }
  return lines;
}

/** ESPN answers one day per call (a date range is refused), so a run reads at most four days. */
export const ESPN_MAX_DAYS = 4;

export async function fetchEspnScoreboardSource(
  key: CompetitionKey,
  from: Date,
  to: Date,
  opts: { fetch?: FetchLike; now?: () => Date; kind?: "fixtures" | "results" } = {},
): Promise<PfieSource | null> {
  const league = ESPN_SOCCER_LEAGUES[key];
  if (!league) return null;
  const doFetch = opts.fetch ?? (globalThis.fetch as unknown as FetchLike);
  const DAY = 86_400_000;
  // Results look back from the end of the window; fixtures look forward from its start.
  const start =
    opts.kind === "fixtures" ? from.getTime() : Math.max(from.getTime(), to.getTime() - (ESPN_MAX_DAYS - 1) * DAY);
  const end = opts.kind === "fixtures" ? Math.min(to.getTime(), from.getTime() + (ESPN_MAX_DAYS - 1) * DAY) : to.getTime();
  const days: string[] = [];
  for (let t = Date.parse(new Date(start).toISOString().slice(0, 10)); t <= end && days.length < ESPN_MAX_DAYS; t += DAY) {
    days.push(ymd(new Date(t)));
  }
  const base = `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard`;
  const read = async (day: string): Promise<string[]> => {
    try {
      const response = await doFetch(`${base}?dates=${day}`, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      return response.ok ? espnScoreboardLines(await response.json()) : [];
    } catch (error) {
      console.warn("pfie-espn-scoreboard-failed", JSON.stringify({ key, day, error: error instanceof Error ? error.message : String(error) }));
      return [];
    }
  };
  const lines = [...new Set((await Promise.all(days.map(read))).flat())];
  if (lines.length === 0) return null;
  return {
    index: 0,
    // The text covers every day read; the URL says so (ESPN serves one day per request).
    url: `${base}?dates=${days[days.length - 1]}#days=${days.join(",")}`,
    domain: "espn.com",
    tier: "trusted",
    text: ["# ESPN scoreboard. Kick-off times are UTC.", "Kick-off | Match | Status", ...lines].join("\n"),
    retrievedAt: (opts.now ?? (() => new Date()))().toISOString(),
    via: "api",
  };
}

/**
 * Code-level check that the feed itself prints this final: a full-time line with both clubs (same normalised
 * identity) and the exact score in home-away order. The model's reading of the feed is not trusted on its own.
 */
export function scoreboardPrintsFinal(text: string, home: string, away: string, homeScore: number, awayScore: number): boolean {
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
