import { describe, expect, it } from "vitest";

import enQuests from "@/locales/en-ZA/quests.json";
import afQuests from "@/locales/af/quests.json";
import { buildTodoRows, sortTodoRows, TODO_CODES, TODO_PICKS_TARGET, type TodoSignals } from "./todo-checklist";

const base: TodoSignals = {
  verified: new Set(),
  liveQuests: new Set(["confirm_email", "complete_profile", "enable_mfa", "email_updates", "whatsapp_updates", "refer_friend"]),
  leagueCount: 0,
  pickCount: 1,
  questPoints: { confirm_email: 50, refer_friend: 150 },
};

type Copy = { todo?: { item?: Record<string, { title?: string; description?: string }> } };

describe("TO DO checklist copy", () => {
  for (const [name, copy] of [["en-ZA", enQuests], ["af", afQuests]] as const) {
    it(`has a title and description for every item in ${name}`, () => {
      const items = (copy as Copy).todo?.item ?? {};
      for (const code of TODO_CODES) {
        expect(items[code]?.title, `${name} ${code} title`).toBeTruthy();
        expect(items[code]?.description, `${name} ${code} description`).toBeTruthy();
      }
    });
  }
});

describe("buildTodoRows", () => {
  it("lists live quests and signals with their status", () => {
    const rows = buildTodoRows({ ...base, verified: new Set(["confirm_email"]) });
    expect(rows.map((r) => r.code)).toEqual([...TODO_CODES]);
    expect(rows.find((r) => r.code === "confirm_email")?.done).toBe(true);
    expect(rows.find((r) => r.code === "join_league")?.done).toBe(false);
    expect(rows.find((r) => r.code === "three_picks")).toMatchObject({ done: false, progress: 1 });
  });

  it("marks league and picks done from the member's own data", () => {
    const rows = buildTodoRows({ ...base, leagueCount: 2, pickCount: 7 });
    expect(rows.find((r) => r.code === "join_league")?.done).toBe(true);
    expect(rows.find((r) => r.code === "three_picks")).toMatchObject({ done: true, progress: TODO_PICKS_TARGET });
  });

  it("hides quests that are not live and signals that are still loading", () => {
    const rows = buildTodoRows({ ...base, liveQuests: new Set(["confirm_email"]), leagueCount: null, pickCount: null });
    expect(rows.map((r) => r.code)).toEqual(["confirm_email"]);
  });

  it("never shows points on signal items", () => {
    const rows = buildTodoRows(base);
    expect(rows.find((r) => r.code === "join_league")?.points).toBeNull();
    expect(rows.find((r) => r.code === "refer_friend")?.points).toBe(150);
  });

  it("puts open items before finished ones", () => {
    const rows = sortTodoRows(buildTodoRows({ ...base, verified: new Set(["confirm_email"]) }));
    expect(rows[rows.length - 1]?.code).toBe("confirm_email");
  });
});
