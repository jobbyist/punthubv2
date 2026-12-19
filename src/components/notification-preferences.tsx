import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Check, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { PUSH_CHANGED_EVENT } from "@/lib/push-notifications";
import {
  CATEGORY_OPTIONS,
  DEFAULT_NOTIFICATION_PREFS,
  LIVE_ALERT_EVENT_KEYS,
  TIMEZONE_OPTIONS,
  editableNotificationPrefs,
  preferencesDirty,
  quietHoursIncomplete as isQuietHoursIncomplete,
  type NotificationPrefs,
} from "@/lib/notification-settings";
import { cn } from "@/lib/utils";

type Preferences = NotificationPrefs;
const defaults = DEFAULT_NOTIFICATION_PREFS;

export function NotificationPreferences({
  userId,
  className,
  onDirtyChange,
  onSaved,
  stickyActions = false,
}: {
  userId: string;
  /** Pin the Save row to the bottom of a scrolling container (the Discover drawer). */
  stickyActions?: boolean;
  className?: string;
  /** Lets a container (such as the Discover drawer) warn before closing with unsaved edits. */
  onDirtyChange?: (dirty: boolean) => void;
  onSaved?: () => void;
}) {
  const { t } = useTranslation("account");
  const db = supabase as unknown as SupabaseClient;
  const [value, setValue] = useState<Preferences>(defaults);
  const [saved, setSaved] = useState<Preferences>(defaults);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [liveBusy, setLiveBusy] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.resolve(
      db.from("notification_preferences").select("*").eq("user_id", userId).maybeSingle(),
    )
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setLoadFailed(true);
          return;
        }
        setLoadFailed(false);
        const next = data
          ? ({
              ...defaults,
              ...data,
              quiet_hours_start: data.quiet_hours_start?.slice(0, 5) ?? null,
              quiet_hours_end: data.quiet_hours_end?.slice(0, 5) ?? null,
            } as Preferences)
          : defaults;
        setValue(next);
        setSaved(next);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, db, reload]);

  // The push control above can change push_enabled; re-read only that flag so unsaved edits survive.
  const refreshPushFlag = useCallback(() => {
    void Promise.resolve(
      db
        .from("notification_preferences")
        .select("push_enabled")
        .eq("user_id", userId)
        .maybeSingle(),
    )
      .then(({ data }) => {
        const push = Boolean((data as { push_enabled?: boolean } | null)?.push_enabled);
        setValue((v) => ({ ...v, push_enabled: push }));
        setSaved((v) => ({ ...v, push_enabled: push }));
      })
      .catch(() => undefined); // A failed refresh keeps the last known flag.
  }, [db, userId]);
  useEffect(() => {
    window.addEventListener(PUSH_CHANGED_EVENT, refreshPushFlag);
    return () => window.removeEventListener(PUSH_CHANGED_EVENT, refreshPushFlag);
  }, [refreshPushFlag]);

  const dirty = useMemo(() => !loading && preferencesDirty(value, saved), [loading, value, saved]);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (dirty) setJustSaved(false);
  }, [dirty]);

  const quietHoursIncomplete = isQuietHoursIncomplete(value);

  async function save() {
    setSaving(true);
    // push_enabled and live_score_alerts belong to their own consent flows; saving this form never overwrites them.
    const { error } = await db.from("notification_preferences").upsert(
      {
        user_id: userId,
        ...editableNotificationPrefs(value),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    setSaving(false);
    if (error) {
      // Keep the member's edits on screen so they can retry.
      toast.error(t("preferences.saveError"));
      return;
    }
    setSaved(value);
    setJustSaved(true);
    toast.success(t("preferences.saved"));
    onSaved?.();
  }

  /** Live alerts are opt-in: the consent is recorded first, and the preference only turns on if that worked. */
  async function setLiveAlerts(on: boolean) {
    setLiveBusy(true);
    try {
      const { error: consentError } = await supabase.rpc("record_consent", {
        p_purpose: "live_score_alerts",
        p_granted: on,
        p_notice_version: "2026-12-13-live-alerts",
        p_source: "account",
      });
      if (consentError) return void toast.error(t("liveAlerts.error"));
      const { error } = await db
        .from("notification_preferences")
        .upsert(
          { user_id: userId, live_score_alerts: on, updated_at: new Date().toISOString() },
          { onConflict: "user_id" },
        );
      if (error) return void toast.error(t("liveAlerts.error"));
      setValue((v) => ({ ...v, live_score_alerts: on }));
      setSaved((v) => ({ ...v, live_score_alerts: on }));
      toast.success(t("liveAlerts.saved"));
      onSaved?.();
    } finally {
      setLiveBusy(false);
    }
  }

  function toggleCategory(category: string, checked: boolean) {
    setValue((current) => ({
      ...current,
      categories: checked
        ? [...new Set([...current.categories, category])]
        : current.categories.filter((item) => item !== category),
    }));
  }

  const checkbox = "size-4 shrink-0 accent-primary";

  return (
    <section className={cn("card-surface mt-6 p-5", className)} aria-busy={loading || saving}>
      <div>
        <h2 className="text-lg font-semibold">{t("preferences.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("preferences.body")}</p>
      </div>

      {loadFailed ? (
        <div className="mt-4 border border-border p-4 text-sm" role="alert">
          <p>{t("preferences.loadError")}</p>
          <Button
            className="mt-3"
            variant="outline"
            size="sm"
            onClick={() => setReload((n) => n + 1)}
          >
            {t("preferences.retry")}
          </Button>
        </div>
      ) : loading ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="flex min-h-12 items-center gap-3 rounded-lg border border-border p-3 text-sm">
              <input
                type="checkbox"
                className={checkbox}
                checked={value.in_app_enabled}
                onChange={(e) => setValue((v) => ({ ...v, in_app_enabled: e.target.checked }))}
              />
              {t("preferences.inApp")}
            </label>
            <label className="flex min-h-12 items-center gap-3 rounded-lg border border-border p-3 text-sm">
              <input
                type="checkbox"
                className={checkbox}
                checked={value.email_enabled}
                onChange={(e) => setValue((v) => ({ ...v, email_enabled: e.target.checked }))}
              />
              {t("preferences.email")}
            </label>
            <div className="rounded-lg border border-border p-3 text-sm text-muted-foreground">
              {t("preferences.pushNote")}
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-3 text-sm text-muted-foreground">
              {t("notifications.whatsappSoon")}
              <span className="bg-primary-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary">
                {t("notifications.whatsappPro")}
              </span>
            </div>
          </div>

          <div className="mt-5 border border-border p-3">
            <h3 className="text-sm font-semibold">{t("liveAlerts.title")}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{t("liveAlerts.body")}</p>
            <ul
              className="mt-3 flex flex-wrap gap-1.5"
              aria-label={t("preferences.liveEventsLabel")}
            >
              {LIVE_ALERT_EVENT_KEYS.map((key) => (
                <li
                  key={key}
                  className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground"
                >
                  {t(key)}
                </li>
              ))}
            </ul>
            <label className="mt-3 flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                className={checkbox}
                checked={value.live_score_alerts}
                disabled={liveBusy}
                onChange={(e) => void setLiveAlerts(e.target.checked)}
              />
              {t("liveAlerts.toggle")}
              {liveBusy && (
                <LoaderCircle className="size-3.5 animate-spin text-muted-foreground" aria-hidden />
              )}
            </label>
            <p className="mt-2 text-xs text-muted-foreground">{t("liveAlerts.consentNote")}</p>
            {value.live_score_alerts && !value.push_enabled && (
              <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                {t("liveAlerts.needPush")}
              </p>
            )}
          </div>

          <fieldset className="mt-5">
            <legend className="text-sm font-semibold">{t("preferences.categoriesTitle")}</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {CATEGORY_OPTIONS.map(([key, label]) => (
                <label key={key} className="flex min-h-9 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    className={checkbox}
                    checked={value.categories.includes(key)}
                    onChange={(e) => toggleCategory(key, e.target.checked)}
                  />
                  {t(label)}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-5">
            <legend className="text-sm font-semibold">{t("preferences.quietTitle")}</legend>
            <p className="mt-1 text-xs text-muted-foreground">{t("preferences.quietBody")}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="text-xs text-muted-foreground">
                {t("preferences.quietStart")}
                <input
                  type="time"
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={value.quiet_hours_start ?? ""}
                  onChange={(e) =>
                    setValue((v) => ({ ...v, quiet_hours_start: e.target.value || null }))
                  }
                />
              </label>
              <label className="text-xs text-muted-foreground">
                {t("preferences.quietEnd")}
                <input
                  type="time"
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={value.quiet_hours_end ?? ""}
                  onChange={(e) =>
                    setValue((v) => ({ ...v, quiet_hours_end: e.target.value || null }))
                  }
                />
              </label>
              <label className="text-xs text-muted-foreground">
                {t("preferences.timezone")}
                <select
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={value.timezone}
                  onChange={(e) => setValue((v) => ({ ...v, timezone: e.target.value }))}
                >
                  {TIMEZONE_OPTIONS.map(([tz, label]) => (
                    <option key={tz} value={tz}>
                      {t(label)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {quietHoursIncomplete && (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                {t("preferences.quietIncomplete")}
              </p>
            )}
          </fieldset>
        </>
      )}

      <div
        className={cn(
          "mt-4 flex flex-wrap items-center justify-end gap-3",
          stickyActions &&
            "sticky bottom-0 z-10 -mx-5 -mb-5 rounded-b-xl border-t border-border bg-card px-5 py-3",
        )}
      >
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {dirty ? (
            t("preferences.unsaved")
          ) : justSaved ? (
            <span className="inline-flex items-center gap-1 text-primary">
              <Check className="size-3.5" aria-hidden /> {t("preferences.savedInline")}
            </span>
          ) : null}
        </span>
        <Button
          disabled={loading || loadFailed || saving || !dirty || quietHoursIncomplete}
          onClick={() => void save()}
        >
          {saving && <LoaderCircle className="mr-2 size-4 animate-spin" />}
          {saving ? t("preferences.saving") : t("preferences.save")}
        </Button>
      </div>
    </section>
  );
}
