import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { ARENA_ADMIN_BADGES, fromSast, historyLine, toSast } from "./fantasy-admin";
import { ARENA_BADGES } from "./fantasy-arena";
import en from "@/locales/en-ZA/fantasy-arena.json";

const row = { id: 1, target: null, member: null, detail: null, at: "", by: null };

describe("Admin > Fantasy Arena helpers", () => {
  it("reads a date field as South African time, and writes it back the same", () => {
    expect(fromSast("2026-12-28T19:00")).toBe("2026-12-28T17:00:00.000Z");
    expect(fromSast("2026-12-29T00:30")).toBe("2026-12-28T22:30:00.000Z");
    expect(toSast("2026-12-28T22:30:00Z")).toBe("2026-12-29T00:30");
    for (const wrong of ["", "2026-12-28", "2026-13-40T19:00"]) expect(fromSast(wrong)).toBeNull();
  });

  it("offers every Arena badge under the name players see, and the database accepts each one", () => {
    const sql = readFileSync(
      join(
        import.meta.dirname,
        "../../supabase/migrations/20261225234500_fantasy_arena_manage.sql",
      ),
      "utf8",
    );
    expect(ARENA_ADMIN_BADGES.map(([k]) => k).sort()).toEqual(
      ARENA_BADGES.map((b) => b.key).sort(),
    );
    for (const [key, name] of ARENA_ADMIN_BADGES) {
      expect(name).toBe((en.badges.name as Record<string, string>)[key]);
      expect(sql).toContain(`'${key}'`);
    }
  });

  it("puts changes in plain words, and still shows one it does not know", () => {
    expect(
      historyLine({
        ...row,
        action: "fantasy_round_moved",
        detail: { sport: "rugby", kind: "league", number: 3, rest: true },
      }),
    ).toBe("Moved: Rugby round 3 and the rounds after it");
    expect(
      historyLine({
        ...row,
        action: "fantasy_member_blocked",
        member: "sam",
        detail: { on: true },
      }),
    ).toBe("@sam kept out");
    expect(historyLine({ ...row, action: "fantasy_quick_cup" })).toBe("Quick cup");
  });
});
