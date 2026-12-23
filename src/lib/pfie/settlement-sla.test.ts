import { describe, expect, it } from "vitest";

import { adminOverdueAlert } from "./settlement-alerts.server";
import { summariseSettlement, type SlaRow } from "./settlement-sla";

const now = new Date("2026-12-12T20:00:00Z");
const row = (o: Partial<SlaRow>): SlaRow => ({
  fixture_id: "f",
  competition: "Serie A",
  home: "Lecce",
  away: "Sassuolo",
  kickoff_at: "2026-12-12T17:00:00Z",
  status: "finished",
  home_score: 0,
  away_score: 1,
  picks: 1,
  settled: 1,
  first_settled_at: "2026-12-12T19:05:00Z",
  last_settled_at: "2026-12-12T19:05:00Z",
  ...o,
});

describe("settlement time", () => {
  it("times a graded match from estimated full time (kick-off + 110 minutes)", () => {
    const s = summariseSettlement([row({})], now);
    expect(s.fixtures[0]!.minutesToSettle).toBe(15);
    expect(s).toMatchObject({ timed: 1, withinTarget: 1, withinTargetPct: 100, medianMinutes: 15 });
  });

  it("flags open picks more than 30 minutes after full time, and counts them as misses", () => {
    const s = summariseSettlement(
      [
        row({ fixture_id: "a" }),
        row({
          fixture_id: "b",
          kickoff_at: "2026-12-12T17:30:00Z",
          status: "scheduled",
          settled: 0,
          first_settled_at: null,
          last_settled_at: null,
          home_score: null,
          away_score: null,
          picks: 2,
        }),
      ],
      now,
    );
    expect(s.overdue.map((f) => f.fixtureId)).toEqual(["b"]);
    expect(s.overdue[0]).toMatchObject({ open: 2, minutesOpen: 40 });
    expect(s).toMatchObject({ timed: 2, withinTarget: 1, withinTargetPct: 50 });
    expect(s.slowest!.fixtureId).toBe("b");
  });

  it("does not flag a match that is still inside its 30 minutes", () => {
    const s = summariseSettlement(
      [
        row({
          kickoff_at: "2026-12-12T17:45:00Z",
          status: "scheduled",
          settled: 0,
          first_settled_at: null,
        }),
      ],
      now,
    );
    expect(s.overdue).toHaveLength(0);
    expect(s.timed).toBe(0);
  });

  it("leaves postponed and cancelled matches out of the timing", () => {
    const s = summariseSettlement(
      [row({ status: "postponed", home_score: null, away_score: null })],
      now,
    );
    expect(s.fixtures[0]!.untimed).toBe(true);
    expect(s.timed).toBe(0);
    expect(s.withinTargetPct).toBeNull();
  });

  it("reports a partly graded match as overdue for the picks still open", () => {
    const s = summariseSettlement(
      [row({ picks: 3, settled: 2, kickoff_at: "2026-12-12T16:00:00Z" })],
      now,
    );
    expect(s.overdue[0]).toMatchObject({ open: 1 });
  });
});

describe("overdue alert", () => {
  it("names the match and open picks, deduplicated per fixture, with no member data", async () => {
    const { overdueAlert } = await import("./settlement-alerts.server");
    const a = overdueAlert({
      fixtureId: "x1",
      competition: "Premier League",
      home: "Man City",
      away: "Chelsea",
      kickoffAt: "2026-12-12T17:30:00Z",
      status: "scheduled",
      open: 2,
      minutesOpen: 41,
    });
    expect(a.key).toBe("settlement-overdue:x1");
    expect(a.subject).toBe("Picks not graded 30 min after full time: Man City v Chelsea");
    expect(a.rows).toContainEqual(["Open picks", "2"]);
    expect(JSON.stringify(a)).not.toMatch(/@|user|member id/i);
  });
});

describe("admin overdue alert", () => {
  const f = {
    fixtureId: "abc",
    competition: "EPL",
    home: "Man City",
    away: "Chelsea",
    kickoffAt: "2026-12-12T17:30:00Z",
    status: "finished",
    open: 2,
    minutesOpen: 41,
  };
  it("names the match, counts open picks and opens the PFIE tab", () => {
    const a = adminOverdueAlert(f);
    expect(a.kind).toBe("pfie_settlement_overdue");
    expect(a.key).toBe("settlement-overdue:abc");
    expect(a.title).toContain("Man City v Chelsea");
    expect(a.body).toContain("2 open picks");
    expect(a.tab).toBe("pfieLearning");
  });
  it("uses the singular for one pick and carries no member data", () => {
    const a = adminOverdueAlert({ ...f, open: 1 });
    expect(a.body).toContain("1 open pick,");
    expect(JSON.stringify(a)).not.toMatch(/@|user_id|email/i);
  });
});
