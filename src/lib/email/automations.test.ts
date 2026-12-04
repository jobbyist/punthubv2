import { describe, expect, it } from "vitest";

import { restrictedMembers } from "./audience";
import { isMajorMatch, matchDraft } from "./major-matches";
import { isDue } from "./onboarding";

const soccer = (home: string, away: string) => ({ sport: "soccer", home, away });

describe("major matches", () => {
  it("picks derbies and big-club ties only", () => {
    expect(isMajorMatch(soccer("Orlando Pirates", "Kaizer Chiefs"))).toBe(true);
    expect(isMajorMatch(soccer("Arsenal", "Real Madrid"))).toBe(true);
    expect(isMajorMatch(soccer("Atlético Madrid", "Real Madrid"))).toBe(true);
    expect(isMajorMatch(soccer("Orlando Pirates", "Stellenbosch FC"))).toBe(false);
    expect(isMajorMatch(soccer("Inter Miami", "AC Milan"))).toBe(false);
    expect(isMajorMatch(soccer("Arsenal Women", "Chelsea"))).toBe(false);
  });

  it("drafts a consented, Brevo, unsent campaign that expires at kick-off", () => {
    const draft = matchDraft({
      id: "f1",
      ...soccer("Chelsea", "Liverpool"),
      competition: "Premier League",
      kickoff_at: "2026-12-05T10:30:00Z",
      status: "scheduled",
    });
    expect(draft).toMatchObject({ kind: "marketing", status: "draft", provider: "brevo" });
    expect(draft.send_by).toBe("2026-12-05T10:30:00Z");
    expect(draft.content).toContain("Saturday 5 December at 12:30 SAST");
    expect(`${draft.subject} ${draft.content}`).not.toMatch(/win money|guaranteed|odds/i);
  });
});

describe("onboarding", () => {
  const now = new Date("2026-12-10T08:00:00Z");
  const member = (createdAt: string, over = {}) => ({
    createdAt,
    hasProfile: true,
    hasPick: false,
    followsTeam: false,
    ...over,
  });
  it("waits, stops when done and ignores old accounts", () => {
    expect(isDue("first_pick", member("2026-12-09T08:00:00Z"), now)).toBe(false);
    expect(isDue("first_pick", member("2026-12-07T08:00:00Z"), now)).toBe(true);
    expect(isDue("first_pick", member("2026-12-07T08:00:00Z", { hasPick: true }), now)).toBe(false);
    expect(isDue("first_pick", member("2026-10-01T08:00:00Z"), now)).toBe(false);
    expect(isDue("finish_signup", member("2026-12-07T08:00:00Z", { hasProfile: false }), now)).toBe(
      true,
    );
  });
});

describe("promotional audience", () => {
  it("leaves out every open break or self-exclusion", () => {
    const rows = ["active", "reinstatement_requested", "reinstated", "expired"].map((status) => ({
      user_id: status,
      status,
    }));
    expect([...restrictedMembers(rows)]).toEqual(["active", "reinstatement_requested"]);
  });
});
