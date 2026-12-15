import { describe, expect, it } from "vitest";

import {
  leagueCardUrl,
  leagueInviteCardText,
  leagueStandingsShareText,
  type LeagueRow,
} from "./leagues-data";
import {
  fitText,
  linkForDisplay,
  pickPodium,
  PODIUM_SIZE,
  shareCardFileName,
  wrapLines,
} from "./share-card";

const measure = (s: string) => s.length * 10;

function row(id: string, points: number, ranked = true): LeagueRow {
  return {
    user_id: id,
    username: `user_${id}`,
    avatar_url: null,
    picks_settled: 5,
    correct: 3,
    points,
    accuracy: 60,
    ranked,
  };
}

const fmt = { points: (n: number) => `${n} pts`, detail: (a: number) => `${a}%` };

describe("pickPodium", () => {
  const rows = [row("a", 12), row("b", 9), row("c", 7), row("d", 5), row("e", 2, false)];

  it("keeps only the top three ranked members", () => {
    const p = pickPodium(rows, "z", fmt);
    expect(p.top).toHaveLength(PODIUM_SIZE);
    expect(p.top.map((t) => t.rank)).toEqual([1, 2, 3]);
    expect(p.viewerRank).toBeNull();
  });

  it("flags the viewer on the podium without a separate line", () => {
    const p = pickPodium(rows, "b", fmt);
    expect(p.top[1]?.isYou).toBe(true);
    expect(p.viewerRank).toBeNull();
  });

  it("adds the viewer's own rank when they are outside the podium", () => {
    const p = pickPodium(rows, "d", fmt);
    expect(p.viewerRank).toBe(4);
    expect(p.viewerPoints).toBe(5);
  });

  it("never ranks building members", () => {
    expect(pickPodium(rows, "e", fmt).viewerRank).toBeNull();
    expect(pickPodium([row("x", 1, false)], "x", fmt).top).toEqual([]);
  });
});

describe("text helpers", () => {
  it("truncates with an ellipsis only when needed", () => {
    expect(fitText(measure, "short", 100)).toBe("short");
    const out = fitText(measure, "a very long league name", 100);
    expect(out.endsWith("…")).toBe(true);
    expect(measure(out)).toBeLessThanOrEqual(100);
  });

  it("wraps onto at most maxLines and truncates the last", () => {
    const lines = wrapLines(measure, "one two three four five six seven eight", 80, 2);
    expect(lines).toHaveLength(2);
    expect(lines.every((l) => measure(l) <= 80)).toBe(true);
  });

  it("builds a safe file name", () => {
    expect(shareCardFileName("invite", "Braai & Bets! ⚽")).toBe("puntr-invite-braai-bets.png");
    expect(shareCardFileName("standings", "***")).toBe("puntr-standings-mini-league.png");
  });

  it("shows links without protocol or tracking", () => {
    expect(linkForDisplay("https://puntr.co.za/join/ABC?utm_source=whatsapp")).toBe(
      "puntr.co.za/join/ABC",
    );
  });
});

describe("share text and links", () => {
  it("tags links per card and never puts usernames in the text", () => {
    expect(leagueCardUrl("ABC123", "invite")).toContain("utm_campaign=mini_league_invite_card");
    expect(leagueCardUrl("ABC123", "standings")).toContain(
      "utm_campaign=mini_league_standings_card",
    );
    const text = leagueStandingsShareText("The Mates", "ABC123");
    expect(text).toContain("The Mates");
    expect(text).toContain("18+");
    expect(text).not.toMatch(/user_/);
    expect(leagueInviteCardText("The Mates", "ABC123")).toContain("18+");
  });
});
