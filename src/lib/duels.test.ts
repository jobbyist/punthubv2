import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { duelErrorKey, gradeDuels, runDuelSettlement, validCalls, type SettleRow } from "./duels";

const row = (over: Partial<SettleRow>): SettleRow => ({
  duel_id: "d1",
  fixture_status: "finished",
  home_score: 2,
  away_score: 1,
  user_id: "a",
  market: "1X2",
  selection: "home",
  ...over,
});

describe("validCalls", () => {
  it("needs 2 or 3 distinct markets with valid selections", () => {
    expect(validCalls([{ market: "1X2", selection: "home" }])).toBe(false);
    expect(
      validCalls([
        { market: "1X2", selection: "home" },
        { market: "BTTS", selection: "yes" },
      ]),
    ).toBe(true);
    expect(
      validCalls([
        { market: "1X2", selection: "home" },
        { market: "1X2", selection: "away" },
      ]),
    ).toBe(false);
    expect(
      validCalls([
        { market: "1X2", selection: "over" },
        { market: "BTTS", selection: "yes" },
      ]),
    ).toBe(false);
  });
});

describe("gradeDuels", () => {
  it("grades every call with the shared grader", () => {
    const [v] = gradeDuels([
      row({ user_id: "a", market: "1X2", selection: "home" }),
      row({ user_id: "a", market: "BTTS", selection: "yes" }),
      row({ user_id: "b", market: "1X2", selection: "draw" }),
      row({ user_id: "b", market: "OU25", selection: "over" }),
    ]);
    expect(v!.void).toBe(false);
    expect(v!.results.map((r) => r.correct)).toEqual([true, true, false, true]);
  });
  it("voids a duel on a postponed match", () => {
    expect(gradeDuels([row({ fixture_status: "postponed" })])[0]).toMatchObject({ void: true });
  });
  it("leaves a final without a score for later", () => {
    expect(gradeDuels([row({ home_score: null, away_score: null })])).toEqual([]);
  });
  it("runs expire, grade and settle", async () => {
    const settled: string[] = [];
    const report = await runDuelSettlement({
      expire: async () => 2,
      toSettle: async () => [row({}), row({ user_id: "b", selection: "away" })],
      settle: async (v) => (settled.push(v.duelId), "settled"),
    });
    expect(report).toEqual({ expired: 2, graded: 1, outcomes: { settled: 1 } });
    expect(settled).toEqual(["d1"]);
  });
});

describe("runDuelSettlement isolation", () => {
  it("keeps settling after one duel fails", async () => {
    const report = await runDuelSettlement({
      expire: async () => 0,
      toSettle: async () => [row({ duel_id: "bad" }), row({ duel_id: "good" })],
      settle: async (v) => {
        if (v.duelId === "bad") throw new Error("boom");
        return "settled";
      },
    });
    expect(report.outcomes).toEqual({ error: 1, settled: 1 });
  });
});

describe("duelErrorKey", () => {
  it("maps database errors to keys", () => {
    expect(duelErrorKey("insufficient_transferable")).toBe("errors.insufficient_transferable");
    expect(duelErrorKey("on_break")).toBe("errors.on_break");
    expect(duelErrorKey("boom")).toBe("errors.generic");
  });
});

describe("duels and responsible-play breaks", () => {
  const dir = join(import.meta.dirname, "..", "..", "supabase", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql"));

  /** The body of the newest migration that defines the function: what the live database runs. */
  function latest(name: string): string {
    const bodies = files
      .sort()
      .map((f) => readFileSync(join(dir, f), "utf8"))
      .flatMap((sql) => {
        const at = sql.search(
          new RegExp(`create or replace function (public|private)\\.${name}\\(`, "i"),
        );
        if (at < 0) return [];
        const body = sql.slice(at);
        const tag = /as (\$\w*\$)/i.exec(body)?.[1] ?? "$$";
        const open = body.indexOf(tag);
        return [body.slice(0, body.indexOf(tag, open + tag.length))];
      });
    return bodies[bodies.length - 1] ?? "";
  }

  it.each(["create_duel", "accept_duel", "duel_check_stake"])(
    "%s refuses a member on a break",
    (name) => {
      expect(latest(name)).toContain("responsible_play_locked");
      expect(latest(name)).toContain("'on_break'");
    },
  );

  it("holds both profiles before it accepts, so a break starting at that moment is not missed", () => {
    expect(latest("accept_duel")).toMatch(
      /from public\.profiles where id in \(v_uid, v_duel\.challenger\) order by id for no key update;[\s\S]*responsible_play_locked/,
    );
  });

  it("never tells one member that another is on a break", () => {
    expect(latest("create_duel")).toMatch(
      /v_opp\.responsible_play_locked[^;]*'recipient_unavailable'/,
    );
    expect(latest("accept_duel")).toMatch(
      /id = v_duel\.challenger and responsible_play_locked\)[^;]*'duel_unavailable'/,
    );
  });
});
