import { describe, expect, it } from "vitest";

import {
  draftFor,
  heroFixtures,
  MAX_DRAFTS,
  openFixtures,
  parsePending,
  toggleDraft,
  weekStart,
  type PickDraft,
} from "./quick-picks";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const now = new Date("2026-12-24T10:00:00Z");
const fx = (n: number, over = {}) => ({
  id: id(n),
  home: "Hull",
  away: "Liverpool",
  competition: "Premier League",
  kickoff_at: "2026-12-26T17:30:00Z",
  status: "scheduled",
  sport: "soccer",
  ...over,
});
const draft = (n: number, s: PickDraft["selection"] = "home") => draftFor(fx(n), s);

describe("quick picks", () => {
  it("adds, changes and removes a pick", () => {
    const one = toggleDraft([], draft(1, "home"));
    expect(one).toHaveLength(1);
    expect(toggleDraft(one, draft(1, "away"))[0]?.selection).toBe("away");
    expect(toggleDraft(one, draft(1, "home"))).toHaveLength(0);
  });

  it("stops at the cap but still lets a pick be changed", () => {
    const full = Array.from({ length: MAX_DRAFTS }, (_, i) => draft(i));
    expect(toggleDraft(full, draft(99))).toHaveLength(MAX_DRAFTS);
    expect(toggleDraft(full, draft(0, "draw"))[0]?.selection).toBe("draw");
  });

  it("offers only football that has not kicked off", () => {
    const rows = [
      fx(1),
      fx(2, { kickoff_at: "2026-12-24T09:59:00Z" }),
      fx(3, { status: "live" }),
      fx(4, { sport: "rugby" }),
    ];
    expect(openFixtures(rows, now).map((f) => f.id)).toEqual([id(1)]);
  });

  it("starts the week on Monday 00:00 in South Africa", () => {
    expect(weekStart(now).toISOString()).toBe("2026-12-20T22:00:00.000Z");
    // Sunday 23:30 SAST still belongs to the week that began the Monday before.
    expect(weekStart(new Date("2026-12-27T21:30:00Z")).toISOString()).toBe(
      "2026-12-20T22:00:00.000Z",
    );
    // 00:30 SAST on Monday is a new week, although it is still Sunday in UTC.
    expect(weekStart(new Date("2026-12-27T22:30:00Z")).toISOString()).toBe(
      "2026-12-27T22:00:00.000Z",
    );
  });

  it("restores waiting picks and drops expired, started or broken ones", () => {
    const store = (picks: unknown[], at = now.getTime()) => JSON.stringify({ at, picks });
    expect(parsePending(store([draft(1)]), now)).toEqual([draft(1)]);
    expect(parsePending(store([draft(1)], now.getTime() - 25 * 3600_000), now)).toEqual([]);
    expect(parsePending(store([{ ...draft(1), kickoffAt: "2026-12-24T09:00:00Z" }]), now)).toEqual(
      [],
    );
    expect(parsePending(store([{ ...draft(1), selection: "win" }, null, 4]), now)).toEqual([]);
    expect(parsePending(store([draft(1)], now.getTime() + 3600_000), now)).toEqual([]);
    expect(parsePending(store([{ ...draft(1), fixtureId: "-".repeat(36) }]), now)).toEqual([]);
    expect(parsePending("not json", now)).toEqual([]);
    expect(parsePending(null, now)).toEqual([]);
  });

  it("leads the hero with fully priced matches and keeps the order otherwise", () => {
    const rows = [fx(1), fx(2), fx(3), fx(4)];
    expect(heroFixtures(rows, new Set([id(3)])).map((f) => f.id)).toEqual([id(3), id(1), id(2)]);
  });
});
