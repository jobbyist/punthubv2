import { describe, expect, it } from "vitest";

import af from "@/locales/af/account.json";
import en from "@/locales/en-ZA/account.json";
import { COMMUNITY_BADGE_KEYS, toProfileBadges, weekRangeLabel } from "@/lib/community-badges";

type Items = Record<string, { name?: string; description?: string }>;
const items = (j: unknown): Items =>
  ((j as { record: { profile: { badges: { items: Items } } } }).record.profile.badges.items);

describe("community badges", () => {
  it("has member-facing copy in en-ZA and af for every badge key", () => {
    for (const lang of [en, af]) {
      for (const key of COMMUNITY_BADGE_KEYS) {
        const item = items(lang)[key];
        expect(item?.name, key).toBeTruthy();
        expect(item?.description, key).toBeTruthy();
      }
    }
  });

  it("drops badges without copy or with an unknown tier", () => {
    const row = { icon: "target", times: 1, best_rank: 1, last_awarded_at: "2026-12-20T00:00:00Z" };
    const out = toProfileBadges([
      { badge_key: "accuracy_ace", tier: "gold", ...row },
      { badge_key: "made_up", tier: "gold", ...row },
      { badge_key: "league_podium", tier: "purple", ...row },
    ]);
    expect(out.map((b) => b.key)).toEqual(["accuracy_ace"]);
  });

  it("labels a Monday-to-Sunday week", () => {
    expect(weekRangeLabel("2026-12-07")).toContain("7");
    expect(weekRangeLabel("lifetime")).toBeNull();
  });
});
