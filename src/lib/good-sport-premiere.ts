/**
 * The Good Sport, season one premiere. Owner decision, 13 Dec 2026: moved from 5 January to March 2027.
 * No day is set yet, so public copy says "March 2027" and nothing counts down or sends.
 * When the owner confirms the day, set `GOOD_SPORT_PREMIERE_AT` (an epoch from Date.parse) and the label:
 * the countdown, the notify-me cut-off and the premiere email cron all follow from these two values.
 */
export const GOOD_SPORT_PREMIERE_LABEL = "March 2027";
export const GOOD_SPORT_PREMIERE_AT: number | null = null;

/** True until the premiere has happened. With no day set it is always upcoming. */
export function goodSportPremiereUpcoming(now: number = Date.now()): boolean {
  return GOOD_SPORT_PREMIERE_AT === null || now < GOOD_SPORT_PREMIERE_AT;
}
