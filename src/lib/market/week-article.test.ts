import { describe, expect, it } from "vitest";

import { parseArticleBody } from "@/lib/newsroom-layout";
import { seoChecks } from "@/lib/newsroom-seo";

import type { Week, WeekMatch } from "./week";
import { weekArticle } from "./week-article";

function week(scores: Partial<Week> = {}, agreed = false): Week {
  const row = (i: number, extra: Partial<WeekMatch> = {}): WeekMatch => ({
    id: `m${i}`,
    home: i ? `Home ${i}` : "Marula Stars",
    away: i ? `Away ${i}` : "Savanna Town",
    competition: "Premier League",
    kickoff_at: `2026-12-3${i % 2}T17:00:00Z`,
    home_score: 2,
    away_score: 1,
    result: "home",
    market: "home",
    model: "home",
    community: "home",
    ...extra,
  });
  return {
    start: "2026-12-29",
    end: "2027-01-04",
    matches: 5,
    market: 5,
    model: 4,
    community: 4,
    members: 1,
    ai: 18,
    rows: [
      row(0, agreed ? {} : { model: "draw", community: null }),
      ...[1, 2, 3, 4].map((i) => row(i)),
    ],
    ...scores,
  };
}

describe("the weekly Newsroom draft", () => {
  it.each([
    ["a clear winner", week()],
    ["a shared top", week({ market: 3, model: 3, community: 2 })],
    ["no disagreement", week({}, true)],
  ])("meets the Newsroom's own rules for %s", (_name, data) => {
    const a = weekArticle(data, 1);
    expect(
      seoChecks(
        { ...a, seo_title: a.seoTitle, seo_description: a.seoDescription },
        parseArticleBody(a.body),
      ),
    ).toEqual([]);
    expect(a.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(a.title.length).toBeLessThanOrEqual(140);
    expect(a.body).not.toContain("—");
    expect(a.body).toContain("0800 006 008");
  });
  it("says exactly what each side called", () => {
    const { body } = weekArticle(week(), 2);
    expect(body).toContain(
      "- **Marula Stars 2-1 Savanna Town:** The market picked Marula Stars, Puntr's model said a draw and the community was split. The market had it right.",
    );
  });
});
