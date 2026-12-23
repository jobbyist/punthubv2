/** NO PUNT INTENDED waiting-list pop-up: when it may open. */
export const NPI_VOL1_AT = Date.parse("2026-12-18T00:00:00+02:00");
export const NPI_MAX_SHOWS = 3;
export const NPI_QUIET_MS = 3 * 86_400_000;
/** From the second page of a visit the reader is browsing; on a first page, wait much longer. */
export const NPI_DELAY_MS = { first: 30_000, later: 8_000 };

/** Only members who use the product see it: signed in this many separate times, with a team and a pick. */
export const NPI_MIN_VISITS = 5;
/** A new visit is counted after this much time away. */
export const NPI_VISIT_GAP_MS = 4 * 3_600_000;

export function countVisit(state: NpiState, now: number): NpiState {
  if (now - state.visitAt < NPI_VISIT_GAP_MS) return state;
  return { ...state, visits: state.visits + 1, visitAt: now };
}

export interface NpiState {
  visits: number;
  visitAt: number;
  shows: number;
  lastAt: number;
  joined: boolean;
}

export const EMPTY_NPI_STATE: NpiState = {
  visits: 0,
  visitAt: 0,
  shows: 0,
  lastAt: 0,
  joined: false,
};

export function parseNpiState(raw: string | null): NpiState {
  try {
    const v = JSON.parse(raw ?? "") as Partial<NpiState>;
    return {
      visits: Number(v.visits) > 0 ? Number(v.visits) : 0,
      visitAt: Number(v.visitAt) > 0 ? Number(v.visitAt) : 0,
      shows: Number(v.shows) > 0 ? Number(v.shows) : 0,
      lastAt: Number(v.lastAt) > 0 ? Number(v.lastAt) : 0,
      joined: v.joined === true,
    };
  } catch {
    return EMPTY_NPI_STATE;
  }
}

const QUIET_ROUTES = /^\/(join|discover|onboarding|welcome|punt-ai|slips|betting-slips)(\/|$)/;

export function npiDue(state: NpiState, now: number, path: string, adFreeRoute: boolean): boolean {
  if (now >= NPI_VOL1_AT || state.joined || state.shows >= NPI_MAX_SHOWS) return false;
  if (state.visits < NPI_MIN_VISITS) return false;
  if (adFreeRoute || QUIET_ROUTES.test(path)) return false;
  return now - state.lastAt >= NPI_QUIET_MS;
}

/** The five editorial pillars of the series; copy lives under `npi.page.pillars.<key>` in `common`. */
export const NPI_PILLARS = [
  "bettingLiteracy",
  "predictionCraft",
  "moneyMind",
  "dataIntegrity",
  "sportsCulture",
] as const;
