import { describe, expect, it } from "vitest";

import {
  pathMatches,
  popupVerdict,
  sastDay,
  type PopupHistory,
  type PopupRow,
} from "./popup-settings";

const row = (over: Partial<PopupRow> = {}): PopupRow => ({
  key: "festive_league",
  label: "Festive",
  description: null,
  enabled: true,
  audience: "all",
  paths: [],
  exclude_paths: [],
  delay_seconds: 8,
  frequency: "daily",
  cooldown_hours: 24,
  starts_at: null,
  ends_at: null,
  priority: 10,
  max_per_day: 1,
  ...over,
});
const master = (over: Partial<PopupRow> = {}) => row({ key: "global", ...over });
const fresh: PopupHistory = { lastShown: null, shownThisSession: false, shownToday: 0 };
const ctx = { signedIn: false, path: "/", now: Date.parse("2026-12-20T10:00:00Z") };

describe("popupVerdict", () => {
  it("opens for a visitor after the configured delay", () => {
    expect(popupVerdict([master(), row()], "festive_league", ctx, fresh)).toEqual({
      allowed: true,
      delayMs: 8000,
    });
  });
  it("is off when the master switch or its own switch is off", () => {
    expect(
      popupVerdict([master({ enabled: false }), row()], "festive_league", ctx, fresh),
    ).toMatchObject({ reason: "master_off" });
    expect(
      popupVerdict([master(), row({ enabled: false })], "festive_league", ctx, fresh),
    ).toMatchObject({ reason: "disabled" });
  });
  it("respects the audience", () => {
    expect(
      popupVerdict([master(), row({ audience: "members" })], "festive_league", ctx, fresh),
    ).toMatchObject({ reason: "audience" });
    expect(
      popupVerdict(
        [master(), row({ audience: "guests" })],
        "festive_league",
        { ...ctx, signedIn: true },
        fresh,
      ),
    ).toMatchObject({ reason: "audience" });
  });
  it("never opens on sign-up, account, safety, legal or league pages", () => {
    for (const path of [
      "/join",
      "/admin",
      "/wallet",
      "/responsible-play",
      "/terms",
      "/leagues",
      "/l/ZN4R6ZF",
      "/account/settings",
    ])
      expect(
        popupVerdict([master(), row()], "festive_league", { ...ctx, path }, fresh),
      ).toMatchObject({ reason: "quiet_page" });
  });
  it("does not treat a path that only starts with the same letters as a match", () => {
    expect(pathMatches("/fixturesX", ["/fixtures"])).toBe(false);
    expect(pathMatches("/fixtures/12", ["/fixtures"])).toBe(true);
    expect(pathMatches("/", ["/"])).toBe(true);
    expect(pathMatches("/fixtures", ["/"])).toBe(false);
  });
  it("limits it to chosen pages", () => {
    const rows = [master(), row({ paths: ["/fixtures"] })];
    expect(popupVerdict(rows, "festive_league", { ...ctx, path: "/" }, fresh)).toMatchObject({
      reason: "page",
    });
    expect(
      popupVerdict(rows, "festive_league", { ...ctx, path: "/fixtures" }, fresh),
    ).toMatchObject({ allowed: true });
  });
  it("honours the date window", () => {
    expect(
      popupVerdict(
        [master(), row({ starts_at: "2026-12-26T00:00:00Z" })],
        "festive_league",
        ctx,
        fresh,
      ),
    ).toMatchObject({ reason: "not_started" });
    expect(
      popupVerdict(
        [master(), row({ ends_at: "2026-12-20T00:00:00Z" })],
        "festive_league",
        ctx,
        fresh,
      ),
    ).toMatchObject({ reason: "ended" });
  });
  it("caps pop-ups per day, once, per session and by cooldown", () => {
    const rows = [master(), row()];
    expect(popupVerdict(rows, "festive_league", ctx, { ...fresh, shownToday: 1 })).toMatchObject({
      reason: "daily_cap",
    });
    expect(
      popupVerdict([master(), row({ frequency: "once" })], "festive_league", ctx, {
        ...fresh,
        lastShown: 1,
      }),
    ).toMatchObject({ reason: "once" });
    expect(
      popupVerdict(
        [master({ max_per_day: 5 }), row({ frequency: "session" })],
        "festive_league",
        ctx,
        { ...fresh, shownThisSession: true },
      ),
    ).toMatchObject({ reason: "session" });
    expect(
      popupVerdict(rows, "festive_league", ctx, { ...fresh, lastShown: ctx.now - 3_600_000 }),
    ).toMatchObject({ allowed: false });
  });
  it("shows again the next local day once the cooldown has passed", () => {
    const yesterday = ctx.now - 25 * 3_600_000;
    expect(sastDay(yesterday)).toBeLessThan(sastDay(ctx.now));
    expect(
      popupVerdict([master(), row()], "festive_league", ctx, { ...fresh, lastShown: yesterday }),
    ).toMatchObject({ allowed: true });
  });
  it("fails closed for the Festive League without settings, and open for the older pop-ups", () => {
    expect(popupVerdict(null, "festive_league", ctx, fresh)).toMatchObject({ allowed: false });
    expect(popupVerdict(null, "npi", ctx, fresh)).toMatchObject({ allowed: true });
  });
  it("lets older pop-ups keep their own schedule when timing is skipped", () => {
    const rows = [master(), row({ key: "npi", frequency: "once" })];
    expect(
      popupVerdict(rows, "npi", ctx, { ...fresh, lastShown: 1, shownToday: 3 }, { timing: false }),
    ).toMatchObject({ allowed: true });
  });
});
