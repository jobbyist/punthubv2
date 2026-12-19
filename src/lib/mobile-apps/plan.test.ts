import { describe, expect, it } from "vitest";

import {
  gateMet,
  isOverdue,
  itemsFor,
  marchGateChecks,
  phase1Checks,
  progress,
  type GateInput,
  type PlanItem,
} from "./plan";

const item = (over: Partial<PlanItem>): PlanItem => ({
  id: "x",
  kind: "step",
  platform: "android",
  title: "Step",
  detail: null,
  owner: "claude",
  status: "todo",
  decision: null,
  notes: null,
  due_on: null,
  sort: 0,
  updated_at: "2026-12-19T00:00:00Z",
  ...over,
});

const today: GateInput = {
  lastCompleteWap: 2,
  humans: 31,
  activated: 0,
  matured: 28,
  privateLeagues: 0,
  pushSubscribers: 2,
  w1Any: 2,
  w1Cohort: 4,
  w4Any: 0,
  w4Cohort: 0,
};

describe("mobile app plan", () => {
  it("shows shared items under each platform", () => {
    const items = [
      item({ id: "a", platform: "android" }),
      item({ id: "i", platform: "ios" }),
      item({ id: "b", platform: "both" }),
    ];
    expect(itemsFor(items, "android").map((i) => i.id)).toEqual(["a", "b"]);
    expect(itemsFor(items, "ios").map((i) => i.id)).toEqual(["i", "b"]);
    expect(itemsFor(items, "all")).toHaveLength(3);
  });

  it("leaves skipped items out of progress", () => {
    const p = progress([
      item({ status: "done" }),
      item({ status: "skipped" }),
      item({ status: "in_progress" }),
    ]);
    expect(p).toEqual({ done: 1, open: 1, total: 2 });
  });

  it("flags open items past their due date only", () => {
    expect(isOverdue(item({ due_on: "2026-12-18" }), "2026-12-19")).toBe(true);
    expect(isOverdue(item({ due_on: "2026-12-19" }), "2026-12-19")).toBe(false);
    expect(isOverdue(item({ due_on: "2026-12-18", status: "done" }), "2026-12-19")).toBe(false);
    expect(isOverdue(item({ due_on: null }), "2026-12-19")).toBe(false);
  });

  it("keeps the Phase 1 gate unmet on the 18 Dec numbers", () => {
    const checks = phase1Checks(today);
    expect(checks.find((c) => c.label.startsWith("Weekly"))?.met).toBe(false);
    expect(checks.find((c) => c.label === "W1 retention")?.actual).toBe(50);
    expect(gateMet(checks)).toBe(false);
  });

  it("treats a check without data as not met", () => {
    const checks = marchGateChecks({ ...today, lastCompleteWap: 300 });
    expect(checks.find((c) => c.label === "W4 retention")?.met).toBeNull();
    expect(gateMet(checks)).toBe(false);
    expect(gateMet(marchGateChecks({ ...today, lastCompleteWap: 300, w4Any: 30, w4Cohort: 100 }))).toBe(
      true,
    );
  });
});
