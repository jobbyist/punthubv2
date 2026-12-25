/**
 * Settlement time: minutes from full time to the moment a match's picks were graded. The owner's target is 30
 * minutes. Full time is estimated as kick-off + 110 minutes (90 minutes, half-time and typical added time); a
 * match that runs long makes the figure look slightly worse, never better.
 */
export const FULL_TIME_AFTER_KICKOFF_MIN = 110;
export const SETTLEMENT_TARGET_MIN = 30;

export interface SlaRow {
  fixture_id: string;
  competition: string;
  home: string;
  away: string;
  kickoff_at: string;
  status: string;
  home_score: number | null;
  away_score: number | null;
  picks: number;
  settled: number;
  first_settled_at: string | null;
  last_settled_at: string | null;
}

export interface SlaFixture {
  fixtureId: string;
  competition: string;
  home: string;
  away: string;
  kickoffAt: string;
  status: string;
  score: string | null;
  picks: number;
  open: number;
  /** Minutes from estimated full time to the first grade; null while nothing is graded. */
  minutesToSettle: number | null;
  /** Open picks and more than the target past full time. */
  overdue: boolean;
  /** Minutes past full time now, for open matches. */
  minutesOpen: number | null;
  /** Postponed, cancelled or abandoned: graded by rule, not timed. */
  untimed: boolean;
}

export interface SlaSummary {
  fixtures: SlaFixture[];
  overdue: SlaFixture[];
  timed: number;
  withinTarget: number;
  /** Share of timed matches graded within the target, 0-100; null when nothing was timed. */
  withinTargetPct: number | null;
  medianMinutes: number | null;
  p90Minutes: number | null;
  slowest: SlaFixture | null;
}

const UNTIMED = new Set(["postponed", "cancelled", "abandoned"]);

const percentile = (sorted: number[], p: number): number | null =>
  sorted.length
    ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!
    : null;

export function summariseSettlement(rows: SlaRow[], now: Date): SlaSummary {
  const fixtures = rows.map((row): SlaFixture => {
    const fullTime = Date.parse(row.kickoff_at) + FULL_TIME_AFTER_KICKOFF_MIN * 60_000;
    const open = Math.max(0, row.picks - row.settled);
    const untimed = UNTIMED.has(row.status);
    const minutesToSettle =
      row.first_settled_at && !untimed
        ? Math.max(0, Math.round((Date.parse(row.first_settled_at) - fullTime) / 60_000))
        : null;
    const minutesOpen = open > 0 ? Math.round((now.getTime() - fullTime) / 60_000) : null;
    return {
      fixtureId: row.fixture_id,
      competition: row.competition,
      home: row.home,
      away: row.away,
      kickoffAt: row.kickoff_at,
      status: row.status,
      score:
        row.home_score !== null && row.away_score !== null
          ? `${row.home_score}-${row.away_score}`
          : null,
      picks: row.picks,
      open,
      minutesToSettle,
      overdue: open > 0 && minutesOpen !== null && minutesOpen > SETTLEMENT_TARGET_MIN,
      minutesOpen,
      untimed,
    };
  });
  // A match still open past the target counts as a miss, timed at how long it has been open so far.
  const timedValues = fixtures
    .filter((f) => !f.untimed && (f.minutesToSettle !== null || f.overdue))
    .map((f) => f.minutesToSettle ?? f.minutesOpen!)
    .sort((a, b) => a - b);
  const withinTarget = timedValues.filter((m) => m <= SETTLEMENT_TARGET_MIN).length;
  const slowest =
    [...fixtures]
      .filter((f) => !f.untimed && (f.minutesToSettle !== null || f.overdue))
      .sort(
        (a, b) =>
          (b.minutesToSettle ?? b.minutesOpen ?? 0) - (a.minutesToSettle ?? a.minutesOpen ?? 0),
      )[0] ?? null;
  return {
    fixtures,
    overdue: fixtures
      .filter((f) => f.overdue)
      .sort((a, b) => (b.minutesOpen ?? 0) - (a.minutesOpen ?? 0)),
    timed: timedValues.length,
    withinTarget,
    withinTargetPct: timedValues.length
      ? Math.round((withinTarget / timedValues.length) * 100)
      : null,
    medianMinutes: percentile(timedValues, 50),
    p90Minutes: percentile(timedValues, 90),
    slowest,
  };
}
