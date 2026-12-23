/**
 * Quick picks (UX upgrades, owner approved 23 Dec 2026): one tap per match, then a review with odds and confidence
 * filled in, then lock. A pick made before signing up waits on this device and is locked by the new member.
 *
 * Match result only. Nothing here posts a pick: every pick goes through `create_prediction`, which re-checks it.
 */
import { saDayKey } from "@/lib/format";
import type { UpcomingFixture } from "@/lib/fixtures";

export type Outcome = "home" | "draw" | "away";
export const OUTCOMES: readonly Outcome[] = ["home", "draw", "away"];

/** Middle of the 1 to 5 scale. The member can change it before locking. */
export const DEFAULT_CONFIDENCE = 3;
/** Three picks in a Monday to Sunday week is Puntr's weekly goal (see the measurement definitions). */
export const WEEKLY_GOAL = 3;
export const MAX_DRAFTS = 10;

/** What a tapped pick needs to be shown again later without loading the fixture. No personal data. */
export interface PickDraft {
  fixtureId: string;
  selection: Outcome;
  home: string;
  away: string;
  competition: string;
  kickoffAt: string;
}

export function draftFor(
  f: Pick<UpcomingFixture, "id" | "home" | "away" | "competition" | "kickoff_at">,
  selection: Outcome,
): PickDraft {
  return {
    fixtureId: f.id,
    selection,
    home: f.home,
    away: f.away,
    competition: f.competition,
    kickoffAt: f.kickoff_at,
  };
}

/** Adds or changes a pick; tapping the same result again removes it. Past the cap, the list is unchanged. */
export function toggleDraft(drafts: PickDraft[], next: PickDraft): PickDraft[] {
  const current = drafts.find((d) => d.fixtureId === next.fixtureId);
  if (current?.selection === next.selection)
    return drafts.filter((d) => d.fixtureId !== next.fixtureId);
  if (current) return drafts.map((d) => (d.fixtureId === next.fixtureId ? next : d));
  return drafts.length >= MAX_DRAFTS ? drafts : [...drafts, next];
}

export function openFixtures<T extends { kickoff_at: string; status: string; sport: string }>(
  fixtures: T[],
  now: Date,
): T[] {
  return fixtures.filter(
    (f) =>
      f.sport === "soccer" && f.status === "scheduled" && Date.parse(f.kickoff_at) > now.getTime(),
  );
}

/** Monday 00:00 in South Africa for the week `now` falls in. */
export function weekStart(now: Date): Date {
  const midnight = new Date(`${saDayKey(now)}T00:00:00+02:00`);
  // Noon keeps the UTC weekday equal to the South African one.
  const weekday = new Date(midnight.getTime() + 12 * 3600_000).getUTCDay();
  return new Date(midnight.getTime() - ((weekday + 6) % 7) * 86_400_000);
}

// ---------------------------------------------------------------------------------------------------------------
// Picks waiting for sign-up. Kept on this device only, for 24 hours or until kick-off.

export const PENDING_PICKS_KEY = "puntr:pending-picks";
const TTL_MS = 24 * 3600_000;

function isDraft(v: unknown): v is PickDraft {
  if (!v || typeof v !== "object") return false;
  const d = v as Record<string, unknown>;
  return (
    typeof d["fixtureId"] === "string" &&
    /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(d["fixtureId"]) &&
    OUTCOMES.includes(d["selection"] as Outcome) &&
    ["home", "away", "competition"].every(
      (k) => typeof d[k] === "string" && (d[k] as string).length <= 120,
    ) &&
    typeof d["kickoffAt"] === "string" &&
    Number.isFinite(Date.parse(d["kickoffAt"]))
  );
}

/** Reads a stored value; anything expired, kicked off or malformed is dropped. */
export function parsePending(raw: string | null, now: Date): PickDraft[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { at?: unknown; picks?: unknown };
    if (typeof data.at !== "number") return [];
    const age = now.getTime() - data.at;
    if (age < 0 || age > TTL_MS) return [];
    if (!Array.isArray(data.picks)) return [];
    return data.picks
      .filter(isDraft)
      .filter((d) => Date.parse(d.kickoffAt) > now.getTime())
      .slice(0, MAX_DRAFTS);
  } catch {
    return [];
  }
}

export function pendingPicks(now: Date = new Date()): PickDraft[] {
  try {
    return parsePending(window.localStorage.getItem(PENDING_PICKS_KEY), now);
  } catch {
    return [];
  }
}

export function rememberPendingPicks(picks: PickDraft[], now: Date = new Date()) {
  try {
    if (picks.length === 0) window.localStorage.removeItem(PENDING_PICKS_KEY);
    else
      window.localStorage.setItem(
        PENDING_PICKS_KEY,
        JSON.stringify({ at: now.getTime(), picks: picks.slice(0, MAX_DRAFTS) }),
      );
  } catch {
    /* storage can be blocked; the member picks again after signing up */
  }
}

/** Homepage hero: matches with a price for every result first, then kick-off order (already PSL first). */
export function heroFixtures<T extends { id: string }>(
  fixtures: T[],
  priced: ReadonlySet<string>,
  count = 3,
): T[] {
  return [
    ...fixtures.filter((f) => priced.has(f.id)),
    ...fixtures.filter((f) => !priced.has(f.id)),
  ].slice(0, count);
}
