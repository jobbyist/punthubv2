import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { homeFixturePhase } from "./home-matchday";
import {
  CATEGORY_OPTIONS,
  DEFAULT_NOTIFICATION_PREFS,
  LIVE_ALERT_EVENT_KEYS,
  PUSH_STATE_LABEL_KEYS,
  TIMEZONE_OPTIONS,
  devicePushState,
  editableNotificationPrefs,
  preferencesDirty,
  quietHoursIncomplete,
} from "./notification-settings";
import { flattenStrings } from "./translations";

const load = (code: string, ns: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(join(import.meta.dirname, "..", "locales", code, `${ns}.json`), "utf8"),
    ),
  );

describe("devicePushState", () => {
  const base = {
    supported: true,
    permission: "granted" as const,
    accountEnabled: true,
    deviceSubscribed: true,
  };

  it("is on only with account opt-in, granted permission and a device subscription", () => {
    expect(devicePushState(base)).toBe("on");
    expect(devicePushState({ ...base, deviceSubscribed: false })).toBe("otherDevice");
    expect(devicePushState({ ...base, accountEnabled: false })).toBe("off");
  });

  it("never claims delivery when the browser cannot deliver", () => {
    expect(devicePushState({ ...base, supported: false })).toBe("unsupported");
    expect(devicePushState({ ...base, permission: "unsupported" })).toBe("unsupported");
    expect(devicePushState({ ...base, permission: "denied" })).toBe("blocked");
    expect(devicePushState({ ...base, permission: "default" })).toBe("otherDevice");
    expect(devicePushState({ ...base, permission: "default", accountEnabled: false })).toBe("off");
  });
});

describe("notification preference edits", () => {
  it("ignores category order and blank quiet hours when deciding if there are unsaved edits", () => {
    const saved = { ...DEFAULT_NOTIFICATION_PREFS };
    expect(
      preferencesDirty({ ...saved, categories: ["matchday", "service", "account"] }, saved),
    ).toBe(false);
    expect(preferencesDirty({ ...saved, quiet_hours_start: "" }, saved)).toBe(false);
    expect(preferencesDirty({ ...saved, email_enabled: false }, saved)).toBe(true);
    expect(preferencesDirty({ ...saved, quiet_hours_start: "22:00" }, saved)).toBe(true);
  });

  it("never writes push or live-alert flags from the Save button", () => {
    const fields = Object.keys(
      editableNotificationPrefs({ ...DEFAULT_NOTIFICATION_PREFS, push_enabled: true }),
    );
    expect(fields).not.toContain("push_enabled");
    expect(fields).not.toContain("live_score_alerts");
  });

  it("treats a half-set quiet-hours window as incomplete", () => {
    expect(quietHoursIncomplete({ quiet_hours_start: "22:00", quiet_hours_end: null })).toBe(true);
    expect(quietHoursIncomplete({ quiet_hours_start: null, quiet_hours_end: null })).toBe(false);
    expect(quietHoursIncomplete({ quiet_hours_start: "22:00", quiet_hours_end: "07:00" })).toBe(
      false,
    );
  });
});

describe("homeFixturePhase", () => {
  it("separates live, upcoming and full-time fixtures", () => {
    expect(homeFixturePhase("scheduled", null)).toBe("upcoming");
    expect(homeFixturePhase("live", null)).toBe("live");
    expect(homeFixturePhase("scheduled", { kind: "score", state: "in_play" })).toBe("live");
    expect(homeFixturePhase("scheduled", { kind: "none" })).toBe("live");
    expect(homeFixturePhase("live", { kind: "score", state: "finished" })).toBe("finished");
  });
});

describe("settings copy", () => {
  const accountKeys = [
    ...CATEGORY_OPTIONS.map(([, label]) => label),
    ...LIVE_ALERT_EVENT_KEYS,
    ...TIMEZONE_OPTIONS.map(([, label]) => label),
    ...Object.values(PUSH_STATE_LABEL_KEYS),
  ];
  it.each(["en-ZA", "af"])("has %s copy for every templated settings key", (code) => {
    const copy = load(code, "account");
    for (const key of accountKeys) expect(copy[key], `${code} account:${key}`).toBeTruthy();
  });
});
