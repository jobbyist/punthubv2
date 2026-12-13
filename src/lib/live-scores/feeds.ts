/**
 * Parsers for the two live-score feeds. Both return only matches that are in play (or just finished, awaiting
 * the verified result). A match the feed has not started, or a score it does not print, is left out: no guessing.
 */
import type { Feed } from "@/lib/pfie/espn";

import type { FeedMatch, LiveState } from "./core";

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const MINUTE = /^\d{1,3}(\+\d{1,2})?'?$/;

/** "67'" or "45'+2'" -> "67'" / "45+2'". Anything else is dropped. */
export function cleanMinute(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.replace(/'\+/g, "+").trim();
  if (!MINUTE.test(v)) return null;
  return v.endsWith("'") ? v : `${v}'`;
}

function espnState(name: string, state: string): LiveState | null {
  if (state === "post") return /^STATUS_(FULL_TIME|FINAL)/.test(name) ? "finished" : null;
  if (state !== "in") return null;
  if (name === "STATUS_HALFTIME") return "half_time";
  if (name === "STATUS_SHOOTOUT" || name === "STATUS_PENALTY") return "penalties";
  if (/EXTRA|OVERTIME|ET/.test(name)) return "extra_time";
  return "in_play";
}

export function espnLiveMatches(
  payload: unknown,
  feed: Pick<Feed, "team" | "rename"> = {},
): FeedMatch[] {
  if (!isObject(payload) || !Array.isArray(payload["events"])) return [];
  const out: FeedMatch[] = [];
  for (const event of payload["events"]) {
    if (!isObject(event) || typeof event["date"] !== "string") continue;
    const competition = Array.isArray(event["competitions"]) ? event["competitions"][0] : null;
    const status = isObject(event["status"]) ? event["status"] : null;
    const type = status && isObject(status["type"]) ? status["type"] : null;
    if (!isObject(competition) || !type || !Array.isArray(competition["competitors"])) continue;
    const state = espnState(String(type["name"] ?? ""), String(type["state"] ?? ""));
    if (!state) continue;
    const competitors = competition["competitors"] as unknown[];
    const side = (where: string) =>
      competitors.find((c) => isObject(c) && c["homeAway"] === where) as
        Record<string, unknown> | undefined;
    const home = side("home");
    const away = side("away");
    const name = (c?: Record<string, unknown>) =>
      c && isObject(c["team"]) && typeof c["team"]["displayName"] === "string"
        ? c["team"]["displayName"]
        : "";
    const score = (c?: Record<string, unknown>) =>
      c && /^\d{1,2}$/.test(String(c["score"] ?? "")) ? Number(c["score"]) : null;
    if (!name(home) || !name(away)) continue;
    if (feed.team && name(home) !== feed.team && name(away) !== feed.team) continue;
    const hs = score(home);
    const as = score(away);
    if (hs === null || as === null) continue;
    if (Number.isNaN(Date.parse(event["date"]))) continue;
    out.push({
      home: feed.rename?.[name(home)] ?? name(home),
      away: feed.rename?.[name(away)] ?? name(away),
      kickoffAt: new Date(event["date"]).toISOString(),
      homeScore: hs,
      awayScore: as,
      state,
      minute:
        state === "in_play" || state === "extra_time"
          ? cleanMinute(status?.["displayClock"])
          : null,
      source: "espn",
    });
  }
  return out;
}

const API_STATES: Record<string, LiveState> = {
  "1H": "in_play",
  "2H": "in_play",
  LIVE: "in_play",
  HT: "half_time",
  ET: "extra_time",
  BT: "extra_time",
  P: "penalties",
  FT: "finished",
  AET: "finished",
  PEN: "finished",
};

/** API-Football `/fixtures?live=...` response (`response[]`). */
export function apiSportsLiveMatches(payload: unknown): FeedMatch[] {
  if (!isObject(payload) || !Array.isArray(payload["response"])) return [];
  const out: FeedMatch[] = [];
  for (const item of payload["response"]) {
    if (
      !isObject(item) ||
      !isObject(item["fixture"]) ||
      !isObject(item["teams"]) ||
      !isObject(item["goals"])
    )
      continue;
    const fixture = item["fixture"];
    const status = isObject(fixture["status"]) ? fixture["status"] : {};
    const state = API_STATES[String(status["short"] ?? "")];
    const teams = item["teams"];
    const home = isObject(teams["home"]) ? teams["home"]["name"] : null;
    const away = isObject(teams["away"]) ? teams["away"]["name"] : null;
    const hs = item["goals"]["home"];
    const as = item["goals"]["away"];
    if (!state || typeof home !== "string" || typeof away !== "string") continue;
    if (!Number.isInteger(hs) || !Number.isInteger(as) || typeof fixture["date"] !== "string")
      continue;
    if (Number.isNaN(Date.parse(fixture["date"]))) continue;
    const elapsed = typeof status["elapsed"] === "number" ? status["elapsed"] : null;
    out.push({
      home,
      away,
      kickoffAt: new Date(fixture["date"]).toISOString(),
      homeScore: hs as number,
      awayScore: as as number,
      state,
      minute:
        state === "in_play" || state === "extra_time"
          ? elapsed !== null
            ? cleanMinute(`${elapsed}'`)
            : null
          : null,
      source: "apisports",
    });
  }
  return out;
}
