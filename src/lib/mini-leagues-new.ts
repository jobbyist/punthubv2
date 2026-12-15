/** The "New" tag on Mini-Leagues in the header, menus and footer. It retires itself after eight weeks. */
export const MINI_LEAGUES_NEW_UNTIL = Date.parse("2027-02-09T00:00:00+02:00");

export function miniLeaguesIsNew(now = Date.now()): boolean {
  return now < MINI_LEAGUES_NEW_UNTIL;
}
