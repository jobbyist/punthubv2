import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type Preferences = {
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

const defaults: Preferences = {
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
const categoryOptions = [
  ["account", "Account and security"],
  ["service", "Pick, duel and account activity"],
  ["matchday", "Followed-team matchday reminders"],
  ["product", "Product updates"],
  ["marketing", "Offers and promotions"],
] as const;

export function NotificationPreferences({ userId }: { userId: string }) {
  const { t } = useTranslation("account");
  const db = supabase as unknown as SupabaseClient;
  const [value, setValue] = useState<Preferences>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.resolve(
      db.from("notification_preferences").select("*").eq("user_id", userId).maybeSingle(),
    )
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          toast.error("Could not load notification preferences.");
        } else if (data) {
          setValue({
            ...defaults,
            ...data,
            quiet_hours_start: data.quiet_hours_start?.slice(0, 5) ?? null,
            quiet_hours_end: data.quiet_hours_end?.slice(0, 5) ?? null,
          } as Preferences);
        }
      })
      .catch(() => {
        if (active) toast.error("Could not load notification preferences.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, db]);

  async function save() {
    setSaving(true);
    // push_enabled belongs to the device opt-in flow; saving this form must never overwrite it.
    const { push_enabled: _pushEnabled, live_score_alerts: _liveAlerts, ...editable } = value;
    const { error } = await db.from("notification_preferences").upsert(
      {
        user_id: userId,
        ...editable,
        quiet_hours_start: value.quiet_hours_start || null,
        quiet_hours_end: value.quiet_hours_end || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    setSaving(false);
    if (error) toast.error("Could not save notification preferences.");
    else toast.success("Notification preferences saved.");
  }

  /** Live alerts are opt-in: the consent is recorded first, and the preference only turns on if that worked. */
  async function setLiveAlerts(on: boolean) {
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
    toast.success(t("liveAlerts.saved"));
  }

  function toggleCategory(category: string, checked: boolean) {
    setValue((current) => ({
      ...current,
      categories: checked
        ? [...new Set([...current.categories, category])]
        : current.categories.filter((item) => item !== category),
    }));
  }

  return (
    <section className="card-surface mt-6 p-5">
      <div>
        <h2 className="text-lg font-semibold">Notification preferences</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose what Puntr sends and when. Your browser push permission remains separately
          controlled above.
        </p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
          <input
            type="checkbox"
            checked={value.in_app_enabled}
            onChange={(e) => setValue((v) => ({ ...v, in_app_enabled: e.target.checked }))}
          />
          In-app notifications
        </label>
        <label className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
          <input
            type="checkbox"
            checked={value.email_enabled}
            onChange={(e) => setValue((v) => ({ ...v, email_enabled: e.target.checked }))}
          />
          Email notifications
        </label>
        <div className="rounded-lg border border-border p-3 text-sm text-muted-foreground">
          Push notifications are managed by the opt-in control above. Promotional push still
          requires the latest consent.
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
        <label className="mt-3 flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={value.live_score_alerts}
            disabled={loading}
            onChange={(e) => void setLiveAlerts(e.target.checked)}
          />
          {t("liveAlerts.toggle")}
        </label>
        <p className="mt-2 text-xs text-muted-foreground">{t("liveAlerts.consentNote")}</p>
        {!value.push_enabled && (
          <p className="mt-1 text-xs text-muted-foreground">{t("liveAlerts.needPush")}</p>
        )}
      </div>
      <div className="mt-5">
        <h3 className="text-sm font-semibold">Notification categories</h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {categoryOptions.map(([key, label]) => (
            <label key={key} className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={value.categories.includes(key)}
                onChange={(e) => toggleCategory(key, e.target.checked)}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
      <div className="mt-5">
        <h3 className="text-sm font-semibold">Quiet hours</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Automated notifications are deferred during this window. Leave both times blank to disable
          quiet hours.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="text-xs text-muted-foreground">
            Start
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
            End
            <input
              type="time"
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={value.quiet_hours_end ?? ""}
              onChange={(e) => setValue((v) => ({ ...v, quiet_hours_end: e.target.value || null }))}
            />
          </label>
          <label className="text-xs text-muted-foreground">
            Time zone
            <select
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={value.timezone}
              onChange={(e) => setValue((v) => ({ ...v, timezone: e.target.value }))}
            >
              <option value="Africa/Johannesburg">South Africa (SAST)</option>
              <option value="Europe/London">United Kingdom</option>
              <option value="America/New_York">US Eastern</option>
            </select>
          </label>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button
          disabled={
            loading || saving || Boolean(value.quiet_hours_start) !== Boolean(value.quiet_hours_end)
          }
          onClick={() => void save()}
        >
          {saving ? "Saving…" : "Save preferences"}
        </Button>
      </div>
    </section>
  );
}
