import { describe, expect, it } from "vitest";

import { activeCompetitions } from "@/lib/sports/competitions";

import {
  budgetAllowsRun,
  cooldownRemainingMs,
  fixtureIdFromOverdueKey,
  RUN_NOW_COOLDOWN_MIN,
  RUN_NOW_JOBS,
  runNowPath,
} from "./run-now";

const keys = activeCompetitions("soccer").map((c) => c.key as string);

describe("runNowPath", () => {
  it("builds a watchdog-style results path scoped to one competition", () => {
    expect(runNowPath("results", "bafana-friendlies", keys)).toBe(
      "/api/cron/sync-results?priority=1&only=bafana-friendlies&force=1",
    );
  });
  it("covers every run type", () => {
    for (const job of RUN_NOW_JOBS) expect(runNowPath(job, "epl", keys)).toContain("/api/cron/");
  });
  it("limits standings and history to the launch ten", () => {
    expect(runNowPath("standings", "bafana-friendlies", keys)).toBeNull();
    expect(runNowPath("history", "epl", keys)).toContain("job=history");
  });
  it("rejects unknown jobs, unknown keys and injected values", () => {
    expect(runNowPath("settle", "epl", keys)).toBeNull();
    expect(runNowPath("results", "nope", keys)).toBeNull();
    expect(runNowPath("results", "epl&x=1", keys)).toBeNull();
    expect(runNowPath("results", "../epl", keys)).toBeNull();
  });
});

describe("cooldown and budget", () => {
  const now = Date.parse("2026-12-12T22:00:00Z");
  it("waits out the cool-down, then allows a run", () => {
    expect(cooldownRemainingMs("results", "2026-12-12T21:58:00Z", now)).toBe(3 * 60_000);
    expect(cooldownRemainingMs("results", "2026-12-12T21:50:00Z", now)).toBe(0);
    expect(cooldownRemainingMs("fixtures", null, now)).toBe(0);
    expect(RUN_NOW_COOLDOWN_MIN.fixtures).toBeGreaterThan(RUN_NOW_COOLDOWN_MIN.results);
  });
  it("blocks only when the Parallel spend period is used up", () => {
    expect(budgetAllowsRun({ spentUsd: 10, limitUsd: 10 })).toBe(false);
    expect(budgetAllowsRun({ spentUsd: 4, limitUsd: 10 })).toBe(true);
    expect(budgetAllowsRun(null)).toBe(true);
  });
});

describe("fixtureIdFromOverdueKey", () => {
  it("reads the fixture id from an overdue alert key only", () => {
    const id = "632bde46-fea5-43d1-aac7-aa1a93c88186";
    expect(fixtureIdFromOverdueKey(`settlement-overdue:${id}`)).toBe(id);
    expect(fixtureIdFromOverdueKey(`other:${id}`)).toBeNull();
    expect(fixtureIdFromOverdueKey("settlement-overdue:abc")).toBeNull();
  });
});

describe("cooldown per job", () => {
  it("uses each job's own cool-down, not the results one", () => {
    const now = Date.parse("2026-12-12T22:00:00Z");
    const ten = "2026-12-12T21:50:00Z";
    expect(cooldownRemainingMs("results", ten, now)).toBe(0);
    expect(cooldownRemainingMs("standings", ten, now)).toBe(20 * 60_000);
  });
});
