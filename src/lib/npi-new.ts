/**
 * The "New" tag on NO PUNT INTENDED. in the header, menus and side navigation (owner, 19 Dec 2026). It retires
 * itself when Vol. 3 goes live, on Thu 31 Dec 2026 at 12:00 SAST.
 */
export const NPI_NEW_UNTIL = Date.parse("2026-12-31T12:00:00+02:00");

export function npiIsNew(now = Date.now()): boolean {
  return now < NPI_NEW_UNTIL;
}
