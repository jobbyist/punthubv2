import { describe, expect, it } from "vitest";

import enAdmin from "@/locales/en-ZA/admin.json";

import {
  GIVEAWAY_STATUSES,
  GROWTH_PRIORITIES,
  LEGAL_STATUSES,
  MILESTONE_STATUSES,
  entriesForLeagueSize,
  metricValue,
  planDay,
} from "./growth-hub";

const growth = (
  enAdmin as unknown as {
    growth: {
      milestoneStatus: Record<string, string>;
      legalStatus: Record<string, string>;
      giveawayStatus: Record<string, string>;
      priority: Record<string, string>;
    };
  }
).growth;

describe("growth hub copy", () => {
  it("has copy for every status and priority", () => {
    for (const s of MILESTONE_STATUSES) expect(growth.milestoneStatus[s]).toBeTruthy();
    for (const s of LEGAL_STATUSES) expect(growth.legalStatus[s]).toBeTruthy();
    for (const s of GIVEAWAY_STATUSES) expect(growth.giveawayStatus[s]).toBeTruthy();
    for (const s of GROWTH_PRIORITIES) expect(growth.priority[s]).toBeTruthy();
  });
});

describe("entries and plan day", () => {
  it("gives 0/1/2/3 entries by league size", () => {
    expect([3, 4, 7, 8, 14, 15, 30].map((n) => entriesForLeagueSize(n))).toEqual([
      0, 1, 1, 2, 2, 3, 3,
    ]);
  });
  it("maps metrics and clamps the plan day", () => {
    expect(metricValue({ wap_last_week: 12 } as never, "wap")).toBe(12);
    expect(metricValue({} as never, "wap")).toBeNull();
    expect(planDay(new Date("2026-12-14T10:00:00Z"))).toBe(0);
    expect(planDay(new Date("2027-06-12T10:00:00Z"))).toBe(180);
    expect(planDay(new Date("2030-01-01T00:00:00Z"))).toBe(180);
  });
});
