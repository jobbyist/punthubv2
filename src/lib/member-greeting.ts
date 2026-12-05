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
