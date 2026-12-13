/**
 * Goal and full-time alerts. Pure rules, unit-tested. An alert reports a live, unofficial score only: it never says
 * a pick won or lost, and it never reads or changes pick grading. Grading follows the verified result.
 */

/** Hard cap on live alerts per member per day (SAST day). */
export const LIVE_ALERT_DAILY_CAP = 6;

export type LiveAlertKind = "goal" | "full_time";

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
 * What changed since the last snapshot. The first sight of a fixture only records it (no alert), so starting the
 * poller mid-match never sends a burst. A score going down (a corrected feed) is ignored.
 */
export function detectAlerts(prev: ScoreSnapshot | null, next: LiveScoreInput): LiveAlertEvent[] {
  if (!prev) return [];
  const out: LiveAlertEvent[] = [];
  const base = {
    fixtureId: next.fixture_id,
    home: next.home_score,
    away: next.away_score,
    minute: next.minute,
  };
  if (next.home_score + next.away_score > prev.home + prev.away && prev.state !== "finished")
    out.push({
      ...base,
      kind: "goal",
      key: `live:goal:${next.fixture_id}:${next.home_score}-${next.away_score}`,
    });
  if (next.state === "finished" && prev.state !== "finished")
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
