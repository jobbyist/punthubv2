import { partOfDay } from "@/lib/user-context";

/**
 * The two lines above a signed-in member's Discover page. Keys are under `quests`. The time of day is South
 * African time (see partOfDay), whatever the device is set to.
 */
export function memberGreeting(firstVisit: boolean, now: Date) {
  return firstVisit
    ? { eyebrow: "welcome.eyebrow" as const, title: "welcome.title" as const }
    : {
        eyebrow: `welcome.partOfDay.${partOfDay(now)}` as const,
        title: "welcome.back" as const,
      };
}

/**
 * The line under the Discover welcome, from the member's real number of locked picks (never from quest progress:
 * a member with picks can still have other Kickoff Quests open). `null` while the count is loading: show nothing.
 */
export function welcomeBody(pickCount: number | null) {
  if (pickCount === null) return null;
  return pickCount > 0
    ? { key: "welcome.bodyPicks" as const, count: pickCount }
    : { key: "welcome.body" as const, count: 0 };
}
