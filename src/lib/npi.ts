/** NO PUNT INTENDED waiting-list pop-up: when it may open. */
export const NPI_VOL1_AT = Date.parse("2026-12-18T00:00:00+02:00");
export const NPI_MAX_SHOWS = 3;
export const NPI_QUIET_MS = 3 * 86_400_000;
/** From the second page of a visit the reader is browsing; on a first page, wait much longer. */
export const NPI_DELAY_MS = { first: 30_000, later: 8_000 };

export interface NpiState {
  shows: number;
  lastAt: number;
  joined: boolean;
}

export const EMPTY_NPI_STATE: NpiState = { shows: 0, lastAt: 0, joined: false };

export function parseNpiState(raw: string | null): NpiState {
  try {
    const v = JSON.parse(raw ?? "") as Partial<NpiState>;
    return {
      shows: Number(v.shows) > 0 ? Number(v.shows) : 0,
      lastAt: Number(v.lastAt) > 0 ? Number(v.lastAt) : 0,
      joined: v.joined === true,
    };
  } catch {
    return EMPTY_NPI_STATE;
  }
}

const QUIET_ROUTES = /^\/(onboarding|welcome|punt-ai|slips|betting-slips)(\/|$)/;

export function npiDue(state: NpiState, now: number, path: string, adFreeRoute: boolean): boolean {
  if (now >= NPI_VOL1_AT || state.joined || state.shows >= NPI_MAX_SHOWS) return false;
  if (adFreeRoute || QUIET_ROUTES.test(path)) return false;
  return now - state.lastAt >= NPI_QUIET_MS;
}
