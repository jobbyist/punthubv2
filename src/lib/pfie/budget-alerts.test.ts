import { describe, expect, it } from "vitest";

import {
  activeBackoffs,
  backoffLane,
  backoffReason,
  budgetAlerts,
  type GuardBackoff,
} from "./budget-alerts";

const now = new Date("2026-12-13T00:00:00Z");
const backoff = (over: Partial<GuardBackoff> = {}): GuardBackoff => ({
  scope: "family",
  scopeKey: "parallel:general",
  blockedUntil: "2027-01-01T00:00:00.000Z",
  reasonCode: "family_monthly_usd_budget_exhausted",
  feature: "pfie:fixtures-results",
  competition: "championship",
  ...over,
});

describe("budget alerts", () => {
  it("alerts at 80% of a ceiling, not below", () => {
    const alerts = budgetAlerts(
      [
        { family: "parallel", monthlyUsd: 150, spentUsd: 120 },
        { family: "parallel-newsroom", monthlyUsd: 12, spentUsd: 9.5 },
        { family: "parallel-aux", monthlyUsd: 0, spentUsd: 1 },
      ],
      [],
      now,
    );
    expect(alerts.map((a) => a.key)).toEqual(["budget-80:parallel:2026-12"]);
    expect(alerts[0]!.title).toContain("80%");
    expect(alerts[0]!.severity).toBe("warning");
  });

  it("is critical at or over the ceiling", () => {
    const [a] = budgetAlerts(
      [{ family: "parallel-synthetic", monthlyUsd: 28, spentUsd: 28 }],
      [],
      now,
    );
    expect(a!.severity).toBe("critical");
  });

  it("alerts for active Parallel backoffs only, with family, lane, reason and end", () => {
    const alerts = budgetAlerts(
      [],
      [
        backoff(),
        backoff({ scopeKey: "parallel:settlement", blockedUntil: "2026-12-12T23:00:00.000Z" }),
        backoff({
          scope: "provider",
          scopeKey: "resend:general",
          reasonCode: "provider_daily_call_cap_exhausted",
        }),
      ],
      now,
    );
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.key).toBe("backoff:family:parallel:general");
    expect(alerts[0]!.title).toBe(
      "Parallel calls paused: parallel (general), monthly ceiling reached",
    );
    expect(alerts[0]!.body).toContain("2027-01-01 00:00 UTC");
    expect(alerts[0]!.body).toContain("pfie:fixtures-results, championship");
  });

  it("marks settlement and global pauses critical", () => {
    const alerts = budgetAlerts(
      [],
      [
        backoff({ scopeKey: "parallel:settlement" }),
        backoff({
          scope: "global",
          scopeKey: "parallel",
          reasonCode: "global_parallel_period_budget_exhausted",
        }),
      ],
      now,
    );
    expect(alerts.every((a) => a.severity === "critical")).toBe(true);
    expect(alerts.some((a) => a.title.includes("US$200 hard stop"))).toBe(true);
  });

  it("splits lanes and explains reasons", () => {
    expect(backoffLane("parallel-chat:low:general")).toEqual({
      target: "parallel-chat:low",
      lane: "general",
    });
    expect(backoffLane("parallel")).toEqual({ target: "parallel", lane: null });
    expect(backoffReason("something_new")).toBe("something new");
    expect(activeBackoffs([backoff({ blockedUntil: "2026-12-12T00:00:00.000Z" })], now)).toEqual(
      [],
    );
  });
});
