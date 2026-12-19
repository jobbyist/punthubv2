/**
 * Pure helpers for the notification settings UI (Account and the Discover "Manage alerts" drawer). No browser or
 * Supabase access here, so the rules can be unit-tested.
 */

export type NotificationPrefs = {
  in_app_enabled: boolean;
  push_enabled: boolean;
  email_enabled: boolean;
  whatsapp_enabled: boolean;
  categories: string[];
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  timezone: string;
  live_score_alerts: boolean;
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  in_app_enabled: true,
  push_enabled: false,
  email_enabled: true,
  whatsapp_enabled: false,
  categories: ["account", "service", "matchday"],
  quiet_hours_start: null,
  quiet_hours_end: null,
  timezone: "Africa/Johannesburg",
  live_score_alerts: false,
};

/** Category keys and their labels (account namespace). Literal keys so tests can check every one has copy. */
export const CATEGORY_OPTIONS = [
  ["account", "preferences.categories.account"],
  ["service", "preferences.categories.service"],
  ["matchday", "preferences.categories.matchday"],
  ["product", "preferences.categories.product"],
  ["marketing", "preferences.categories.marketing"],
] as const;

/** The live-alert events that the single live_score_alerts opt-in already covers (kick-off, goals, HT, FT). */
export const LIVE_ALERT_EVENT_KEYS = [
  "preferences.liveEvents.kickoff",
  "preferences.liveEvents.goal",
  "preferences.liveEvents.halfTime",
  "preferences.liveEvents.fullTime",
] as const;

export const TIMEZONE_OPTIONS = [
  ["Africa/Johannesburg", "preferences.timezones.sast"],
  ["Europe/London", "preferences.timezones.uk"],
  ["America/New_York", "preferences.timezones.usEastern"],
] as const;

/**
 * The fields the Save button writes. push_enabled and live_score_alerts have their own consent flows and are never
 * part of this form's save.
 */
export function editableNotificationPrefs(v: NotificationPrefs) {
  return {
    in_app_enabled: v.in_app_enabled,
    email_enabled: v.email_enabled,
    whatsapp_enabled: v.whatsapp_enabled,
    categories: [...v.categories].sort(),
    quiet_hours_start: v.quiet_hours_start || null,
    quiet_hours_end: v.quiet_hours_end || null,
    timezone: v.timezone,
  };
}

export function preferencesDirty(current: NotificationPrefs, saved: NotificationPrefs): boolean {
  return (
    JSON.stringify(editableNotificationPrefs(current)) !==
    JSON.stringify(editableNotificationPrefs(saved))
  );
}

/** Quiet hours need both ends or neither. */
export function quietHoursIncomplete(
  v: Pick<NotificationPrefs, "quiet_hours_start" | "quiet_hours_end">,
) {
  return Boolean(v.quiet_hours_start) !== Boolean(v.quiet_hours_end);
}

/** What the push control may claim about delivery to this device. */
export type DevicePushState = "unsupported" | "blocked" | "on" | "otherDevice" | "off";

/**
 * Push only counts as "on" when the account is opted in, the browser permission is granted and this device holds a
 * subscription. Otherwise the UI must not say notifications will arrive here.
 */
export function devicePushState(input: {
  supported: boolean;
  permission: NotificationPermission | "unsupported";
  accountEnabled: boolean;
  deviceSubscribed: boolean;
}): DevicePushState {
  if (!input.supported || input.permission === "unsupported") return "unsupported";
  if (input.accountEnabled && input.permission === "granted" && input.deviceSubscribed) return "on";
  if (input.permission === "denied") return "blocked";
  if (input.accountEnabled) return "otherDevice";
  return "off";
}

/** Status label per device state (account namespace); literal keys so the translation tests can see them. */
export const PUSH_STATE_LABEL_KEYS: Record<DevicePushState, string> = {
  unsupported: "pushNotifications.state.unsupported",
  blocked: "pushNotifications.state.blocked",
  on: "pushNotifications.state.on",
  otherDevice: "pushNotifications.state.otherDevice",
  off: "pushNotifications.state.off",
};
