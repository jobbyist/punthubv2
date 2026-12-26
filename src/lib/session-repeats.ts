import type { AuthChangeEvent, User } from "@supabase/supabase-js";

/**
 * The sign-in service repeats itself: it announces the same member when a page opens, each time they come back to the
 * tab and each time their sign-in is renewed. Every repeat used to count as a new member, so the whole page asked the
 * database for everything again. Repeats now count once every few minutes, which still brings a page left open up to
 * date when the member returns to it.
 */
export const SESSION_REREAD_MS = 5 * 60_000;

const REPEATS = new Set<AuthChangeEvent>(["INITIAL_SESSION", "SIGNED_IN", "TOKEN_REFRESHED"]);

/** Events that can announce a member the page already knows. Anything else is always a real change. */
export const mayRepeat = (event: AuthChangeEvent | null): boolean =>
  event === null || REPEATS.has(event);

function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordered);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      // Renewing a sign-in moves these times and changes nothing about the member.
      .filter(([key]) => key !== "updated_at" && key !== "last_sign_in_at")
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, inner]) => [key, ordered(inner)]),
  );
}

/** The same member with the same details. */
export const sameMember = (a: User | null | undefined, b: User | null | undefined): boolean =>
  !!a && !!b && a.id === b.id && JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));

/** Whether an announcement can be ignored: same member, same details, and announced a moment ago. */
export function isRepeat(
  known: { user: User | null | undefined; at: number },
  next: User | null | undefined,
  event: AuthChangeEvent | null,
  now: number,
): boolean {
  return mayRepeat(event) && now - known.at < SESSION_REREAD_MS && sameMember(known.user, next);
}
