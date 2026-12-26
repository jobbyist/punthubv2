import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/format";
import { STALE_AFTER_MS } from "@/lib/live-scores/core";

interface Health {
  source: "espn" | "apisports";
  last_attempt_at: string | null;
  last_ok_at: string | null;
  last_error: string | null;
  last_polled_fixtures: number;
  last_calls: number;
  calls_today: number;
  calls_date: string | null;
  calls_total: number;
}

/** Admin > System: the live-score kill switch, the API-Sports display switch and feed health with call counts. */
export function LiveScoresPanel() {
  const { t } = useTranslation("admin");
  const [settings, setSettings] = useState<{
    enabled: boolean;
    apisports_display_enabled: boolean;
    alerts_enabled: boolean;
  } | null>(null);
  const [health, setHealth] = useState<Health[]>([]);
  const [rows, setRows] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [s, h, r] = await Promise.all([
      supabase
        .from("live_score_settings" as never)
        .select("enabled, apisports_display_enabled, alerts_enabled")
        .eq("id", true)
        .maybeSingle(),
      supabase
        .from("live_score_feed_health" as never)
        .select("*")
        .order("source"),
      supabase.from("live_scores" as never).select("fixture_id", { count: "exact", head: true }),
    ]);
    setSettings(
      (s.data as typeof settings) ?? {
        enabled: false,
        apisports_display_enabled: false,
        alerts_enabled: false,
      },
    );
    setHealth((h.data ?? []) as unknown as Health[]);
    setRows(r.count ?? 0);
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30_000);
    return () => {
      clearInterval(id);
    };
  }, [load]);

  async function save(patch: Partial<NonNullable<typeof settings>>) {
    setSaving(true);
    const { error } = await supabase
      .from("live_score_settings" as never)
      .update({ ...patch, updated_at: new Date().toISOString() } as never)
      .eq("id", true);
    setSaving(false);
    if (error) {
      toast.error(t("liveScores.saveFailed"));
      return;
    }
    toast.success(t("liveScores.saved"));
    await load();
  }

  if (!settings) return <div className="h-24 animate-pulse bg-muted" aria-hidden />;
  const now = Date.now();
  const stale = (h: Health) =>
    settings.enabled && h.last_ok_at !== null && now - Date.parse(h.last_ok_at) > STALE_AFTER_MS;

  return (
    <section className="card-surface p-5">
      <h2 className="font-display text-lg font-bold">{t("liveScores.title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("liveScores.intro")}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="flex items-center justify-between gap-3 border border-border p-3 text-sm">
          <span>
            <span className="font-semibold">{t("liveScores.killSwitch")}</span>
            <span className="block text-xs text-muted-foreground">
              {t("liveScores.killSwitchHint")}
            </span>
          </span>
          <Switch
            checked={settings.enabled}
            disabled={saving}
            onCheckedChange={(v) => void save({ enabled: v })}
            aria-label={t("liveScores.killSwitch")}
          />
        </label>
        <label className="flex items-center justify-between gap-3 border border-border p-3 text-sm">
          <span>
            <span className="font-semibold">{t("liveScores.secondary")}</span>
            <span className="block text-xs text-muted-foreground">
              {t("liveScores.secondaryHint")}
            </span>
          </span>
          <Switch
            checked={settings.apisports_display_enabled}
            disabled={saving}
            onCheckedChange={(v) => void save({ apisports_display_enabled: v })}
            aria-label={t("liveScores.secondary")}
          />
        </label>
        <label className="flex items-center justify-between gap-3 border border-border p-3 text-sm">
          <span>
            <span className="font-semibold">{t("liveScores.alerts")}</span>
            <span className="block text-xs text-muted-foreground">
              {t("liveScores.alertsHint")}
            </span>
          </span>
          <Switch
            checked={settings.alerts_enabled}
            disabled={saving || !settings.enabled}
            onCheckedChange={(v) => void save({ alerts_enabled: v })}
            aria-label={t("liveScores.alerts")}
          />
        </label>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        {t("liveScores.rows", { count: rows ?? 0 })}
      </p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {health.map((h) => (
          <li key={h.source} className="border border-border p-3 text-sm">
            <p className="flex items-center gap-2 font-semibold">
              <span
                className={`size-2 rounded-full ${stale(h) ? "bg-destructive" : h.last_ok_at ? "bg-primary" : "bg-muted-foreground"}`}
                aria-hidden
              />
              {t(`liveScores.source.${h.source}`)}
              {stale(h) && (
                <span className="text-xs font-normal text-destructive">
                  {t("liveScores.stale")}
                </span>
              )}
            </p>
            <dl className="mt-2 space-y-0.5 text-xs text-muted-foreground">
              <div>
                {t("liveScores.lastOk", {
                  at: h.last_ok_at ? formatDateTime(h.last_ok_at) : t("liveScores.never"),
                })}
              </div>
              <div>
                {t("liveScores.lastAttempt", {
                  at: h.last_attempt_at ? formatDateTime(h.last_attempt_at) : t("liveScores.never"),
                })}
              </div>
              <div>
                {t("liveScores.calls", {
                  last: h.last_calls,
                  today: h.calls_today,
                  total: h.calls_total,
                })}
              </div>
              <div>{t("liveScores.polled", { count: h.last_polled_fixtures })}</div>
              {h.last_error && <div className="text-destructive">{h.last_error}</div>}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}
