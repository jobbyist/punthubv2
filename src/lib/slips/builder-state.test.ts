import { describe, expect, it } from "vitest";

import { fixtureOdds } from "@/lib/odds/fair";

import { BUILDER } from "./builder";
import {
  priceOf,
  readPicks,
  togglePick,
  toPick,
  toSlipDraft,
  type SlipPick,
} from "./builder-state";
import { validateDraft } from "./parse";

const f = (n: number) => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  home: `Home ${n}`,
  away: `Away ${n}`,
  competition: "Premier League",
  kickoff_at: "2026-12-26T15:00:00Z",
});
const now = Date.parse("2026-12-24T00:00:00Z");

describe("the slip being built", () => {
  it("keeps one pick per match and stops at the limit", () => {
    let s: SlipPick[] = togglePick([], toPick(f(1), "1X2", "home"));
    s = togglePick(s, toPick(f(1), "BTTS", "yes"));
    expect(s).toHaveLength(1);
    expect(s[0]!.market).toBe("BTTS");
    expect(togglePick(s, toPick(f(1), "BTTS", "yes"))).toEqual([]);
    for (let i = 2; i < 20; i += 1) s = togglePick(s, toPick(f(i), "1X2", "draw"));
    expect(s).toHaveLength(BUILDER.maxLegs);
  });

  it("drops started and malformed picks when it is read back", () => {
    const good = toPick(f(1), "1X2", "home");
    const old = { ...toPick(f(2), "1X2", "home"), kickoffAt: "2026-12-23T15:00:00Z" };
    const bad = { ...toPick(f(3), "1X2", "home"), selection: "maybe" };
    expect(readPicks(JSON.stringify([good, old, bad, good, null]), now)).toEqual([good]);
    expect(readPicks("not json", now)).toEqual([]);
  });

  it("saves with the shown odds, and leaves unpriced picks empty", () => {
    const o = fixtureOdds({ table: { home: 1.6, away: 1 } })!;
    const picks = [toPick(f(1), "OU25", "over"), toPick(f(2), "1X2", "home")];
    const draft = toSlipDraft(picks, (p) => (p.fixtureId === f(1).id ? priceOf(o, p) : null), null);
    expect(draft.betType).toBe("multi");
    expect(draft.legs[0]!.odds).toBeGreaterThan(1);
    expect(draft.legs[1]!.odds).toBeNull();
    expect(validateDraft(draft)).toEqual([]);
  });
});
