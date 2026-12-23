import { describe, expect, it } from "vitest";

import { BUILDER } from "./builder";
import {
  slipTotal,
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

  it("adds up only when every pick has odds, and never invents one", () => {
    const board = { prices: { "OU25:over": 2, "1X2:home": 2.5 }, covers: [], pricedAt: "" };
    const picks = [toPick(f(1), "OU25", "over"), toPick(f(2), "1X2", "home")];
    expect(slipTotal(picks, { [f(1).id]: board, [f(2).id]: board })).toEqual({
      odds: 5,
      chance: 0.2,
    });
    expect(slipTotal(picks, { [f(1).id]: board })).toBeNull();
    expect(slipTotal([], {})).toBeNull();
    const draft = toSlipDraft(picks, { [f(1).id]: board });
    expect(draft.betType).toBe("multi");
    expect(draft.legs.map((l) => l.odds)).toEqual([2, null]);
    expect(draft.totalOdds).toBeNull();
    expect(validateDraft(draft)).toEqual([]);
  });
});
