/**
 * Live scores, pure logic (no I/O). Display only: nothing here reads or writes picks, grading or the PFIE
 * settlement path. A live score is never a result; PFIE's verified result still settles picks.
 */
import { competitions, type CompetitionKey } from "@/lib/sports/competitions";
import { normaliseTeam } from "@/lib/pfie/teams";

export type LiveState = "in_play" | "half_time" | "extra_time" | "penalties" | "finished";
export type LiveSource = "espn" | "apisports";

export interface LiveScoreRow {
  fixture_id: string;
  home_score: number;
  away_score: number;
  state: LiveState;
  minute: string | null;
  source: LiveSource;
  fetched_at: string;
}

/** What a feed says about one match, before it is matched to one of our fixtures. */
export interface FeedMatch {
  home: string;
  away: string;
  kickoffAt: string;
  homeScore: number;
  awayScore: number;
  state: LiveState;
  minute: string | null;
  source: LiveSource;
}

export interface WindowFixture {
  id: string;
  competition: string;
  home: string;
  away: string;
  kickoff_at: string;
  status: string;
}

/** A fixture is polled from 15 minutes before kick-off to 3 hours after it. */
export const POLL_BEFORE_MS = 15 * 60_000;
export const POLL_AFTER_MS = 3 * 3_600_000;
/** A feed that has not answered for this long while fixtures are in play is stale: alert, and hide old scores. */
export const STALE_AFTER_MS = 5 * 60_000;
/** A row older than this is never shown as a live score. */
export const ROW_FRESH_MS = STALE_AFTER_MS;

const SKIP_STATUS = new Set(["finished", "postponed", "abandoned", "cancelled"]);

export function inPollWindow(f: Pick<WindowFixture, "kickoff_at" | "status">, now: Date): boolean {
  if (SKIP_STATUS.has(f.status)) return false;
  const kick = Date.parse(f.kickoff_at);
  if (!Number.isFinite(kick)) return false;
  return now.getTime() >= kick - POLL_BEFORE_MS && now.getTime() <= kick + POLL_AFTER_MS;
}

export const fixturesInWindow = <T extends WindowFixture>(fixtures: T[], now: Date): T[] =>
  fixtures.filter((f) => inPollWindow(f, now));

export function competitionKeyFor(name: string): CompetitionKey | null {
  return competitions.find((c) => c.name === name)?.key ?? null;
}

/** Whole-hour-safe set of UTC days (YYYYMMDD) the in-play fixtures of a competition kick off on: at most two. */
export function kickoffDays(fixtures: Pick<WindowFixture, "kickoff_at">[]): string[] {
  return [
    ...new Set(
      fixtures.map((f) => new Date(f.kickoff_at).toISOString().slice(0, 10).replace(/-/g, "")),
    ),
  ].sort();
}

/**
 * Matches a feed's matches to our fixtures: same two clubs (normalised, home-away order) and a kick-off within
 * six hours. Anything that does not match exactly is left out, never guessed.
 */
export function matchFeedToFixtures(
  fixtures: WindowFixture[],
  feed: FeedMatch[],
  fetchedAt: string,
): LiveScoreRow[] {
  const out: LiveScoreRow[] = [];
  for (const f of fixtures) {
    const h = normaliseTeam(f.home);
    const a = normaliseTeam(f.away);
    const hit = feed.find(
      (m) =>
        normaliseTeam(m.home) === h &&
        normaliseTeam(m.away) === a &&
        Math.abs(Date.parse(m.kickoffAt) - Date.parse(f.kickoff_at)) <= 6 * 3_600_000,
    );
    if (!hit) continue;
    out.push({
      fixture_id: f.id,
      home_score: hit.homeScore,
      away_score: hit.awayScore,
      state: hit.state,
      minute: hit.minute,
      source: hit.source,
      fetched_at: fetchedAt,
    });
  }
  return out;
}

export interface PollPlan {
  /** One ESPN request per competition feed per kick-off day. */
  espn: { key: CompetitionKey; days: string[]; fixtures: WindowFixture[] }[];
  /** Fixtures in the window whose competition has no ESPN feed (secondary source candidates). */
  noEspnCoverage: WindowFixture[];
}

export function planPoll(
  fixtures: WindowFixture[],
  now: Date,
  hasEspnFeed: (key: CompetitionKey) => boolean,
): PollPlan {
  const live = fixturesInWindow(fixtures, now);
  const byKey = new Map<CompetitionKey, WindowFixture[]>();
  const noEspnCoverage: WindowFixture[] = [];
  for (const f of live) {
    const key = competitionKeyFor(f.competition);
    if (key && hasEspnFeed(key)) byKey.set(key, [...(byKey.get(key) ?? []), f]);
    else noEspnCoverage.push(f);
  }
  return {
    espn: [...byKey].map(([key, fs]) => ({ key, days: kickoffDays(fs), fixtures: fs })),
    noEspnCoverage,
  };
}

/** The secondary source waits this long after kick-off before it is asked about a match ESPN covers but has no score for. */
export const SECONDARY_GRACE_MS = 10 * 60_000;
/** The secondary source is asked at most this often (its plan has a daily request limit). */
export const SECONDARY_MIN_GAP_MS = 120_000;

/**
 * The secondary source is asked only about fixtures that have started and that the primary left without a score
 * (no ESPN feed at all, or ESPN has had ten minutes and still has no matching event), and only if its display is
 * switched on.
 */
export function secondaryCandidates(
  plan: PollPlan,
  scored: Set<string>,
  secondaryAllowed: boolean,
  now: Date,
): WindowFixture[] {
  if (!secondaryAllowed) return [];
  const started = (f: WindowFixture, grace: number) =>
    now.getTime() >= Date.parse(f.kickoff_at) + grace;
  return [
    ...plan.noEspnCoverage.filter((f) => started(f, 0)),
    ...plan.espn.flatMap((e) => e.fixtures).filter((f) => started(f, SECONDARY_GRACE_MS)),
  ].filter((f) => !scored.has(f.id));
}

/**
 * Stale: fixtures are in play but the feed has not answered successfully for more than STALE_AFTER_MS. The clock
 * starts at the later of the last good answer and the moment polling was due to start for the current fixtures,
 * so yesterday's last answer never raises an alert at the first poll of a new match day.
 */
export function isFeedStale(opts: {
  fixturesInPlay: number;
  lastOkAt: string | null;
  /** The earliest poll-window start among the fixtures in play. */
  windowStartedAt: Date | null;
  now: Date;
}): boolean {
  if (opts.fixturesInPlay <= 0) return false;
  const last = opts.lastOkAt ? Date.parse(opts.lastOkAt) : NaN;
  const start = opts.windowStartedAt ? opts.windowStartedAt.getTime() : NaN;
  const reference = Math.max(
    Number.isFinite(last) ? last : -Infinity,
    Number.isFinite(start) ? start : -Infinity,
  );
  if (!Number.isFinite(reference)) return false;
  return opts.now.getTime() - reference > STALE_AFTER_MS;
}

/** A score is shown only while it is fresh and the fixture's verified result has not arrived. */
export function liveScoreVisible(
  row: Pick<LiveScoreRow, "fetched_at"> | null | undefined,
  fixtureStatus: string,
  now: Date,
): boolean {
  if (!row || SKIP_STATUS.has(fixtureStatus)) return false;
  return now.getTime() - Date.parse(row.fetched_at) <= ROW_FRESH_MS;
}

/** A fixture that should be in play but has no (fresh) score: shown as "no live score", never guessed. */
export const expectsLiveScore = (
  f: Pick<WindowFixture, "kickoff_at" | "status">,
  now: Date,
): boolean => inPollWindow(f, now) && now.getTime() >= Date.parse(f.kickoff_at);

/** "1-0" for display. */
export const scoreText = (row: Pick<LiveScoreRow, "home_score" | "away_score">): string =>
  `${row.home_score}-${row.away_score}`;
