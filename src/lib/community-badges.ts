/**
 * Community badges (Session 3, owner approved 19 Dec 2026). The catalogue lives in the `community_badges` table (admin
 * switches badges on and off); this list is the one place the member-facing copy keys come from, so a badge added
 * in the database without copy here simply stays hidden instead of showing a raw key.
 */
export const COMMUNITY_BADGE_KEYS = [
  "league_champion",
  "league_runner_up",
  "league_podium",
  "accuracy_ace",
  "accuracy_sharp",
  "accuracy_steady",
  "first_podium",
  "podium_regular",
  "community_star",
] as const;

export type CommunityBadgeKey = (typeof COMMUNITY_BADGE_KEYS)[number];
export type BadgeTier = "gold" | "silver" | "bronze" | "special";

export interface ProfileBadge {
  key: CommunityBadgeKey;
  tier: BadgeTier;
  icon: string;
  times: number;
  bestRank: number | null;
  lastAwardedAt: string;
}

export function isCommunityBadgeKey(key: string): key is CommunityBadgeKey {
  return (COMMUNITY_BADGE_KEYS as readonly string[]).includes(key);
}

const TIERS: readonly string[] = ["gold", "silver", "bronze", "special"];

/** Rows from `profile_badges()`; badges without member-facing copy are dropped. */
export function toProfileBadges(
  rows: {
    badge_key: string;
    tier: string;
    icon: string;
    times: number;
    best_rank: number | null;
    last_awarded_at: string;
  }[],
): ProfileBadge[] {
  const out: ProfileBadge[] = [];
  for (const r of rows) {
    if (!isCommunityBadgeKey(r.badge_key) || !TIERS.includes(r.tier)) continue;
    out.push({
      key: r.badge_key,
      tier: r.tier as BadgeTier,
      icon: r.icon,
      times: r.times,
      bestRank: r.best_rank,
      lastAwardedAt: r.last_awarded_at,
    });
  }
  return out;
}

/** The week a weekly badge covers, from its period key ("2026-12-07" is Monday 7 to Sunday 13 December). */
export function weekRangeLabel(periodKey: string, locale = "en-ZA"): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(periodKey)) return null;
  const start = new Date(`${periodKey}T00:00:00+02:00`);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + 6 * 86_400_000);
  const f = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "Africa/Johannesburg" });
  return `${f.format(start)} to ${f.format(end)}`;
}
