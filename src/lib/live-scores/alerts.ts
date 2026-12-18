/**
 * Kick-off, half-time, goal and full-time alerts. Pure rules, unit-tested. An alert reports a live, unofficial score only: it never says
 * a pick won or lost, and it never reads or changes pick grading. Grading follows the verified result.
 */

/** Hard cap on live alerts per member per day (SAST day). */
export const LIVE_ALERT_DAILY_CAP = 6;

export type LiveAlertKind = "kickoff" | "half_time" | "goal" | "full_time";

export interface ScoreSnapshot {
  home: number;
  away: number;
  state: string;
}

export interface LiveScoreInput {
  fixture_id: string;
  home_score: number;
  away_score: number;
  state: string;
  minute: string | null;
}

export interface LiveAlertEvent {
  kind: LiveAlertKind;
  fixtureId: string;
  home: number;
  away: number;
  minute: string | null;
  /** Unique per fixture and score line, so a repeat poll never alerts twice. */
  key: string;
}

/**
 * What changed since the last snapshot. The first sight of a fixture only alerts for kick-off when it is within
 * six minutes of the scheduled start; other first sightings are silent. A score correction downward is ignored.
 */
export function detectAlerts(
  prev: ScoreSnapshot | null,
  next: LiveScoreInput,
  kickoffAt?: string,
  now: Date = new Date(),
): LiveAlertEvent[] {
  const out: LiveAlertEvent[] = [];
  const base = {
    fixtureId: next.fixture_id,
    home: next.home_score,
    away: next.away_score,
    minute: next.minute,
  };
  const kickoffMs = kickoffAt ? Date.parse(kickoffAt) : NaN;
  // First live sight is enough for kick-off only when the feed arrives close to the scheduled start.
  if (
    next.state === "in_play" &&
    prev?.state !== "in_play" &&
    Number.isFinite(kickoffMs) &&
    now.getTime() >= kickoffMs - 60_000 &&
    now.getTime() <= kickoffMs + 6 * 60_000
  ) {
    out.push({ ...base, kind: "kickoff", key: `live:kickoff:${next.fixture_id}` });
  }
  if (prev && next.state === "half_time" && prev.state !== "half_time")
    out.push({ ...base, kind: "half_time", key: `live:half_time:${next.fixture_id}` });
  if (prev && next.home_score + next.away_score > prev.home + prev.away && prev.state !== "finished")
    out.push({
      ...base,
      kind: "goal",
      key: `live:goal:${next.fixture_id}:${next.home_score}-${next.away_score}`,
    });
  if (prev && next.state === "finished" && prev.state !== "finished")
    out.push({ ...base, kind: "full_time", key: `live:full_time:${next.fixture_id}` });
  return out;
}

export function capRemaining(sentToday: number, cap = LIVE_ALERT_DAILY_CAP): number {
  return Math.max(0, cap - sentToday);
}

/** Start of the member's current SAST day, as an ISO instant. */
export function sastDayStart(now: Date): string {
  const sast = new Date(now.getTime() + 2 * 3_600_000);
  sast.setUTCHours(0, 0, 0, 0);
  return new Date(sast.getTime() - 2 * 3_600_000).toISOString();
}

/** Keys used through a template by the alert text (namespace `account`). One list, checked by a test. */
export const LIVE_ALERT_KEYS = [
  "liveAlerts.kickoffTitle",
  "liveAlerts.kickoffBody",
  "liveAlerts.halfTimeTitle",
  "liveAlerts.halfTimeBody",
  "liveAlerts.goalTitle",
  "liveAlerts.goalBody",
  "liveAlerts.fullTimeTitle",
  "liveAlerts.fullTimeBody",
  "liveAlerts.title",
  "liveAlerts.body",
  "liveAlerts.toggle",
  "liveAlerts.consentNote",
  "liveAlerts.needPush",
  "liveAlerts.saved",
  "liveAlerts.error",
] as const;
