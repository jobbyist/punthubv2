/** Polymarket is not a supported source for the Betway Premiership / PSL. */
export function isPolymarketCompetitionEligible(competition: string): boolean {
  const key = competition.trim().toLowerCase();
  return !/(?:^|[^a-z])psl(?:$|[^a-z])|betway[-\s]+premiership/i.test(key);
}
