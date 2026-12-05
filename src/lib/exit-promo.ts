/** Rules for the exit-intent pop-ups: who sees which, when, and when they stop for good. Pure and unit-tested. */
export const PROMOS = ["draw", "survey", "join"] as const;
export type PromoId = (typeof PROMOS)[number];

export interface PromoState {
  /** Stable per browser, 0 to 99: spreads out timing and order between people. */
  seed: number;
  lastAt: number;
  shows: Partial<Record<PromoId, number>>;
  /** Campaigns this person has completed. They never show again. */
  done: PromoId[];
}

export const PROMO_GAP_MS = 48 * 3_600_000;
export const PROMO_MAX_SHOWS = 3;

export function parsePromoState(raw: string | null, seed: number): PromoState {
  const empty: PromoState = { seed, lastAt: 0, shows: {}, done: [] };
  if (!raw) return empty;
  try {
    const v = JSON.parse(raw) as Partial<PromoState>;
    return {
      seed: Number.isInteger(v.seed) ? (v.seed as number) : seed,
      lastAt: Number(v.lastAt) || 0,
      shows: typeof v.shows === "object" && v.shows ? v.shows : {},
      done: Array.isArray(v.done) ? v.done.filter((d) => PROMOS.includes(d)) : [],
    };
  } catch {
    return empty;
  }
}

/** How long a page must have been read before leaving it can open a pop-up: 25 to 75 seconds. */
export const promoDwellMs = (seed: number) => 25_000 + (seed % 51) * 1000;

export function pickPromo(
  state: PromoState,
  eligible: readonly PromoId[],
  now: number,
): PromoId | null {
  if (now - state.lastAt < PROMO_GAP_MS) return null;
  const open = eligible.filter(
    (id) => !state.done.includes(id) && (state.shows[id] ?? 0) < PROMO_MAX_SHOWS,
  );
  if (open.length === 0) return null;
  // Fewest views first; ties are broken differently for different people.
  const fewest = Math.min(...open.map((id) => state.shows[id] ?? 0));
  const next = open.filter((id) => (state.shows[id] ?? 0) === fewest);
  return next[state.seed % next.length] ?? null;
}

export function countdown(to: number, now: number) {
  const s = Math.max(0, Math.floor((to - now) / 1000));
  return {
    days: Math.floor(s / 86_400),
    hours: Math.floor(s / 3600) % 24,
    minutes: Math.floor(s / 60) % 60,
    seconds: s % 60,
  };
}

const KEY = "puntr:promo";
export const PROMO_EVENT = "puntr:promo:done";

export function readPromo(): PromoState | null {
  try {
    return parsePromoState(window.localStorage.getItem(KEY), Math.floor(Math.random() * 100));
  } catch {
    return null; // Without storage a dismissal could not be remembered, so nothing opens.
  }
}

export function writePromo(state: PromoState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage blocked */
  }
}

/** Call when the member completes what a campaign asks for. */
export function markPromoDone(id: PromoId) {
  const state = readPromo();
  if (!state || state.done.includes(id)) return;
  writePromo({ ...state, done: [...state.done, id] });
}
