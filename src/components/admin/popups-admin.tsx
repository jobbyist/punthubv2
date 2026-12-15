import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { supabase } from "@/integrations/supabase/client";
import {
  clearPopupSettingsCache,
  POPUP_AUDIENCES,
  POPUP_FREQUENCIES,
  type PopupRow,
} from "@/lib/popup-settings";

const db = supabase as unknown as SupabaseClient;
const panel = "card-surface p-5";
const selectCls = "h-9 border border-border bg-background px-2 text-sm";
const label = "text-[11px] font-bold uppercase text-muted-foreground";

type Stat = { popup_key: string; shown: number; clicked: number; dismissed: number };
const toLocal = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");
const list = (v: string) =>
  v
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.startsWith("/"));

function Row({
  row,
  stat,
  onSaved,
}: {
  row: PopupRow;
  stat?: Stat | undefined;
  onSaved: () => void;
}) {
  const { t } = useTranslation("admin");
  const [r, setR] = useState(row);
  const [paths, setPaths] = useState(row.paths.join(", "));
  const [exclude, setExclude] = useState(row.exclude_paths.join(", "));
  const [busy, setBusy] = useState(false);
  const isMaster = row.key === "global";
  const set = <K extends keyof PopupRow>(k: K, v: PopupRow[K]) => setR((x) => ({ ...x, [k]: v }));

  async function save() {
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await db
      .from("popup_settings")
      .update({
        enabled: r.enabled,
        audience: r.audience,
        paths: list(paths),
        exclude_paths: list(exclude),
        delay_seconds: Math.max(0, Math.min(300, Number(r.delay_seconds) || 0)),
        frequency: r.frequency,
        cooldown_hours: Math.max(0, Math.min(720, Number(r.cooldown_hours) || 0)),
        starts_at: r.starts_at ? new Date(r.starts_at).toISOString() : null,
        ends_at: r.ends_at ? new Date(r.ends_at).toISOString() : null,
        priority: Number(r.priority) || 100,
        max_per_day: Math.max(0, Math.min(20, Number(r.max_per_day) || 0)),
        updated_at: new Date().toISOString(),
        updated_by: u.user?.id ?? null,
      })
      .eq("key", row.key);
    setBusy(false);
    if (error) return void toast.error(error.message);
    clearPopupSettingsCache();
    toast.success(t("popups.saved"));
    onSaved();
  }

  const ctr = stat && stat.shown > 0 ? Math.round((stat.clicked / stat.shown) * 100) : 0;
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold">{row.label}</h3>
          {row.description && (
            <p className="mt-1 text-sm text-muted-foreground">{row.description}</p>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={r.enabled}
            onChange={(e) => set("enabled", e.target.checked)}
          />
          {r.enabled ? t("popups.on") : t("popups.off")}
        </label>
      </div>

      {isMaster ? (
        <label className="mt-4 block max-w-xs">
          <span className={label}>{t("popups.maxPerDay")}</span>
          <Input
            type="number"
            min={0}
            max={20}
            value={r.max_per_day}
            onChange={(e) => set("max_per_day", Number(e.target.value))}
            className="mt-1"
          />
          <span className="mt-1 block text-xs text-muted-foreground">
            {t("popups.maxPerDayHint")}
          </span>
        </label>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label>
            <span className={label}>{t("popups.audience")}</span>
            <select
              className={`${selectCls} mt-1 w-full`}
              value={r.audience}
              onChange={(e) => set("audience", e.target.value as PopupRow["audience"])}
            >
              {POPUP_AUDIENCES.map((a) => (
                <option key={a} value={a}>
                  {t(`popups.audiences.${a}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={label}>{t("popups.frequency")}</span>
            <select
              className={`${selectCls} mt-1 w-full`}
              value={r.frequency}
              onChange={(e) => set("frequency", e.target.value as PopupRow["frequency"])}
            >
              {POPUP_FREQUENCIES.map((f) => (
                <option key={f} value={f}>
                  {t(`popups.frequencies.${f}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={label}>{t("popups.delay")}</span>
            <Input
              type="number"
              min={0}
              max={300}
              value={r.delay_seconds}
              onChange={(e) => set("delay_seconds", Number(e.target.value))}
              className="mt-1"
            />
          </label>
          <label>
            <span className={label}>{t("popups.cooldown")}</span>
            <Input
              type="number"
              min={0}
              max={720}
              value={r.cooldown_hours}
              onChange={(e) => set("cooldown_hours", Number(e.target.value))}
              className="mt-1"
            />
          </label>
          <label>
            <span className={label}>{t("popups.starts")}</span>
            <Input
              type="datetime-local"
              value={toLocal(r.starts_at)}
              onChange={(e) =>
                set("starts_at", e.target.value ? new Date(e.target.value).toISOString() : null)
              }
              className="mt-1"
            />
          </label>
          <label>
            <span className={label}>{t("popups.ends")}</span>
            <Input
              type="datetime-local"
              value={toLocal(r.ends_at)}
              onChange={(e) =>
                set("ends_at", e.target.value ? new Date(e.target.value).toISOString() : null)
              }
              className="mt-1"
            />
          </label>
          <label className="sm:col-span-2">
            <span className={label}>{t("popups.paths")}</span>
            <Input
              value={paths}
              onChange={(e) => setPaths(e.target.value)}
              placeholder="/, /fixtures"
              className="mt-1"
            />
            <span className="mt-1 block text-xs text-muted-foreground">
              {t("popups.pathsHint")}
            </span>
          </label>
          <label className="sm:col-span-2">
            <span className={label}>{t("popups.exclude")}</span>
            <Input
              value={exclude}
              onChange={(e) => setExclude(e.target.value)}
              placeholder="/pricing"
              className="mt-1"
            />
          </label>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Button size="sm" onClick={() => void save()} disabled={busy}>
          {t("popups.save")}
        </Button>
        {!isMaster && (
          <p className="text-xs text-muted-foreground tnum">
            {t("popups.stats", {
              shown: stat?.shown ?? 0,
              clicked: stat?.clicked ?? 0,
              dismissed: stat?.dismissed ?? 0,
              ctr,
            })}
          </p>
        )}
      </div>
    </section>
  );
}

/** Admin > Pop-ups: the master switch, and each pop-up's audience, pages, timing and results. */
export function PopupsTab() {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const { data, failed } = useAsync(async () => {
    const [rows, stats] = await Promise.all([
      db.from("popup_settings").select("*").order("priority"),
      db.rpc("admin_popup_stats", { p_days: 14 }),
    ]);
    if (rows.error) throw rows.error;
    return { rows: (rows.data ?? []) as PopupRow[], stats: (stats.data ?? []) as Stat[] };
  }, [tick]);

  const resetMine = () => {
    try {
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith("puntr:popup:"))
        .forEach((k) => window.localStorage.removeItem(k));
      Object.keys(window.sessionStorage)
        .filter((k) => k.startsWith("puntr:popup:"))
        .forEach((k) => window.sessionStorage.removeItem(k));
      toast.success(t("popups.resetDone"));
    } catch {
      toast.error(t("popups.error"));
    }
  };

  if (failed) return <p className="text-sm text-destructive">{t("popups.error")}</p>;
  if (!data) return <p className="text-sm text-muted-foreground">…</p>;
  const ordered = [...data.rows].sort((a, b) =>
    a.key === "global" ? -1 : b.key === "global" ? 1 : a.priority - b.priority,
  );
  return (
    <div className="space-y-5">
      <section className={panel}>
        <h2 className="text-lg">{t("popups.title")}</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{t("popups.intro")}</p>
        <Button size="sm" variant="outline" className="mt-3" onClick={resetMine}>
          {t("popups.reset")}
        </Button>
        <p className="mt-1 text-xs text-muted-foreground">{t("popups.resetHint")}</p>
      </section>
      {ordered.map((row) => (
        <Row
          key={`${row.key}-${tick}`}
          row={row}
          stat={data.stats.find((s) => s.popup_key === row.key)}
          onSaved={() => setTick((n) => n + 1)}
        />
      ))}
    </div>
  );
}
