import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { BUDGET_ALERT_AT, mayDeliver, shouldAlert } from "@/lib/engagement/budget";
import { flattenStrings } from "@/lib/translations";

import {
  capRemaining,
  detectAlerts,
  LIVE_ALERT_DAILY_CAP,
  LIVE_ALERT_KEYS,
  sastDayStart,
} from "./alerts";

const row = (h: number, a: number, state = "in_play") => ({
  fixture_id: "f1",
  home_score: h,
  away_score: a,
  state,
  minute: "34'",
});

describe("live alerts", () => {
  it("records a first sight silently when it is not near kick-off", () => {
    expect(
      detectAlerts(
        null,
        row(2, 1),
        "2026-12-18T08:00:00Z",
        new Date("2026-12-18T10:00:00Z"),
      ),
    ).toEqual([]);
  });
  it("alerts on first live sight close to scheduled kick-off", () => {
    const e = detectAlerts(
      null,
      row(0, 0),
      "2026-12-18T10:00:00Z",
      new Date("2026-12-18T10:02:00Z"),
    );
    expect(e.map((x) => x.kind)).toEqual(["kickoff"]);
    expect(
      detectAlerts(
        { home: 0, away: 0, state: "in_play" },
        row(0, 0),
        "2026-12-18T10:00:00Z",
        new Date("2026-12-18T10:03:00Z"),
      ),
    ).toEqual([]);
  });
  it("alerts once when the feed enters half-time", () => {
    const e = detectAlerts({ home: 1, away: 0, state: "in_play" }, row(1, 0, "half_time"));
    expect(e.map((x) => x.kind)).toEqual(["half_time"]);
    expect(detectAlerts({ home: 1, away: 0, state: "half_time" }, row(1, 0, "half_time"))).toEqual([]);
  });
  it("alerts once per goal and never on a repeat poll", () => {
    const e = detectAlerts({ home: 0, away: 0, state: "in_play" }, row(1, 0));
    expect(e).toHaveLength(1);
    expect(e[0]!.kind).toBe("goal");
    expect(detectAlerts({ home: 1, away: 0, state: "in_play" }, row(1, 0))).toEqual([]);
  });
  it("ignores a corrected-down score", () => {
    expect(detectAlerts({ home: 1, away: 0, state: "in_play" }, row(0, 0))).toEqual([]);
  });
  it("alerts at full time once", () => {
    const e = detectAlerts({ home: 1, away: 0, state: "in_play" }, row(1, 0, "finished"));
    expect(e.map((x) => x.kind)).toEqual(["full_time"]);
    expect(detectAlerts({ home: 1, away: 0, state: "finished" }, row(1, 0, "finished"))).toEqual(
      [],
    );
  });
  it("caps alerts per member per day", () => {
    expect(capRemaining(LIVE_ALERT_DAILY_CAP)).toBe(0);
    expect(capRemaining(2)).toBe(LIVE_ALERT_DAILY_CAP - 2);
  });
  it("finds the SAST day start", () => {
    expect(sastDayStart(new Date("2026-12-13T23:30:00Z"))).toBe("2026-12-13T22:00:00.000Z");
    expect(sastDayStart(new Date("2026-12-13T21:30:00Z"))).toBe("2026-12-12T22:00:00.000Z");
  });
  it.each(["en-ZA", "af"])(
    "has %s copy for every alert key, saying live and unofficial",
    (code) => {
      const copy = flattenStrings(
        JSON.parse(
          readFileSync(
            join(import.meta.dirname, "..", "..", "locales", code, "account.json"),
            "utf8",
          ),
        ),
      );
      for (const k of LIVE_ALERT_KEYS) expect(copy[k], k).toBeTruthy();
      const text = [copy["liveAlerts.goalBody"], copy["liveAlerts.fullTimeBody"]]
        .join(" ")
        .toLowerCase();
      expect(text).not.toMatch(/\b(won|lost|win|lose|wen|verloor)\b/);
      expect(copy["liveAlerts.goalTitle"]!.length).toBeGreaterThan(0);
    },
  );
});

describe("email budget", () => {
  it("alerts admin at 80 percent", () => {
    expect(BUDGET_ALERT_AT).toBe(0.8);
    expect(shouldAlert(78)).toBe(false);
    expect(shouldAlert(80)).toBe(true);
  });
  it("keeps room for service and transactional email", () => {
    expect(mayDeliver("marketing", 48)).toBe(true);
    expect(mayDeliver("marketing", 49)).toBe(false);
    expect(mayDeliver("digest", 80)).toBe(false);
    expect(mayDeliver("service", 90)).toBe(true);
    expect(mayDeliver("auth", 98)).toBe(true);
  });
});
