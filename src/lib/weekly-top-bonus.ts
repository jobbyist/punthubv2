/** Weekly top-predictor PuntPoints bonus (owner, 15 Dec 2026). Mirrors the rules in migration 20261215060000. */
export const WEEKLY_TOP_TIERS = [
  { rank: "1", points: 100 },
  { rank: "2", points: 60 },
  { rank: "3", points: 40 },
  { rank: "4-10", points: 20 },
] as const;

/** Weeks starting 14, 21 and 28 December 2026 pay double. */
export const WEEKLY_TOP_DOUBLE_UNTIL = new Date("2027-01-04T00:00:00+02:00");

export function weeklyTopIsDouble(now: Date = new Date()): boolean {
  return now < WEEKLY_TOP_DOUBLE_UNTIL;
}
