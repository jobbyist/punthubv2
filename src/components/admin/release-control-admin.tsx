import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
const panel = "card-surface p-5";
const selectCls = "h-9 border border-border bg-background px-2 text-sm";

export const COMMS_CHANNELS = ["popup", "email", "newsroom", "legal", "social"] as const;
export const COMMS_STATUSES = ["todo", "ready", "scheduled", "sent", "skipped"] as const;

interface Health {
  signups_24h: number;
  signups_7d: number;
  wap_7d: number;
  picks_24h: number;
  failed_jobs_24h: number;
  resend_today: number;
  resend_daily_cap: number;
  brevo_today: number;
  brevo_daily_cap: number;
  legal_open: number;
  legal_overdue: number;
  tasks_open: number;
  tasks_blocked: number;
  popups_on: number;
  popups_total: number;
  popups_master_on: boolean;
}

interface Comms {
  id: string;
  release: string;
  channel: (typeof COMMS_CHANNELS)[number];
  title: string;
  status: (typeof COMMS_STATUSES)[number];
  scheduled_for: string | null;
  notes: string | null;
}

const toLocal = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");

function Tile({
  label,
  value,
  hint,
  warn,
}: {
  label: string;
  value: string;
  hint?: string;
  warn?: boolean;
}) {
  return (
    <div className={`border p-4 ${warn ? "border-destructive/60" : "border-border"}`}>
      <p className="text-[11px] font-bold uppercase text-muted-foreground">{label}</p>
      <p
        className={`mt-1 font-display text-2xl font-extrabold tnum ${warn ? "text-destructive" : ""}`}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function CommsRow({ row, onSaved }: { row: Comms; onSaved: () => void }) {
  const { t } = useTranslation("admin");
  const [r, setR] = useState(row);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const { error } = await db
      .from("release_comms")
      .update({
        status: r.status,
        scheduled_for: r.scheduled_for ? new Date(r.scheduled_for).toISOString() : null,
        notes: r.notes?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", r.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("release.saved"));
    onSaved();
  }
  return (
    <div className="grid gap-2 border-t border-border py-3 sm:grid-cols-[110px_1fr_130px_190px_auto] sm:items-center">
      <span className="text-[11px] font-bold uppercase text-primary">
        {t(`release.channel.${r.channel}`)}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{r.title}</p>
        <Input
          value={r.notes ?? ""}
          onChange={(e) => setR({ ...r, notes: e.target.value })}
          maxLength={400}
          className="mt-1 h-8 text-xs"
          aria-label={t("release.notes")}
        />
      </div>
      <select
        className={selectCls}
        value={r.status}
        onChange={(e) => setR({ ...r, status: e.target.value as Comms["status"] })}
        aria-label={t("release.status")}
      >
        {COMMS_STATUSES.map((s) => (
          <option key={s} value={s}>
            {t(`release.statuses.${s}`)}
          </option>
        ))}
      </select>
      <input
        type="datetime-local"
        className={selectCls}
        value={toLocal(r.scheduled_for)}
        onChange={(e) => setR({ ...r, scheduled_for: e.target.value || null })}
        aria-label={t("release.when")}
      />
      <Button size="sm" onClick={() => void save()} disabled={busy}>
        {t("release.save")}
      </Button>
    </div>
  );
}

/** Admin > Release control: today's health, the comms calendar for each release, and shortcuts to the trackers. */
export function ReleaseControlTab({ onOpenTab }: { onOpenTab: (tab: string) => void }) {
  const { t } = useTranslation("admin");
  const [nonce, setNonce] = useState(0);
  const [adding, setAdding] = useState({ release: "", channel: "email", title: "" });
  const health = useAsync(async () => {
    const { data, error } = await db.rpc("admin_release_health");
    if (error) throw error;
    return data as Health;
  }, [nonce]);
  const comms = useAsync(async () => {
    const { data, error } = await db
      .from("release_comms")
      .select("*")
      .order("sort_order")
      .order("created_at");
    if (error) throw error;
    return (data ?? []) as Comms[];
  }, [nonce]);

  async function add() {
    if (!adding.release.trim() || !adding.title.trim()) return;
    const { error } = await db.from("release_comms").insert({
      release: adding.release.trim(),
      channel: adding.channel,
      title: adding.title.trim(),
      sort_order: 100,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setAdding({ release: "", channel: "email", title: "" });
    setNonce((n) => n + 1);
  }

  const h = health.data;
  const releases = [...new Set((comms.data ?? []).map((c) => c.release))];
  const links = [
    ["emails", "release.links.emails"],
    ["notifications", "release.links.notifications"],
    ["newsroom", "release.links.newsroom"],
    ["popups", "release.links.popups"],
    ["growth", "release.links.growth"],
    ["platformUpdates", "release.links.platformUpdates"],
  ] as const;

  return (
    <div className="space-y-6">
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg">{t("release.title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("release.intro")}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setNonce((n) => n + 1)}>
            {t("release.refresh")}
          </Button>
        </div>
        {health.loading && <div className="mt-4 h-24 animate-pulse bg-muted" />}
        {health.failed && (
          <p className="mt-4 text-sm text-destructive">{t("release.healthFailed")}</p>
        )}
        {h && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tile
              label={t("release.health.signups")}
              value={String(h.signups_24h)}
              hint={t("release.health.signupsHint", { count: h.signups_7d })}
            />
            <Tile
              label={t("release.health.wap")}
              value={String(h.wap_7d)}
              hint={t("release.health.wapHint")}
            />
            <Tile label={t("release.health.picks")} value={String(h.picks_24h)} />
            <Tile
              label={t("release.health.failedJobs")}
              value={String(h.failed_jobs_24h)}
              warn={h.failed_jobs_24h > 0}
            />
            <Tile
              label={t("release.health.resend")}
              value={`${h.resend_today} / ${h.resend_daily_cap}`}
              warn={h.resend_daily_cap > 0 && h.resend_today >= h.resend_daily_cap * 0.9}
            />
            <Tile
              label={t("release.health.brevo")}
              value={`${h.brevo_today} / ${h.brevo_daily_cap}`}
              warn={h.brevo_daily_cap > 0 && h.brevo_today >= h.brevo_daily_cap * 0.9}
            />
            <Tile
              label={t("release.health.legal")}
              value={String(h.legal_open)}
              hint={t("release.health.legalHint", { count: h.legal_overdue })}
              warn={h.legal_overdue > 0}
            />
            <Tile
              label={t("release.health.popups")}
              value={`${h.popups_on} / ${h.popups_total}`}
              hint={
                h.popups_master_on ? t("release.health.masterOn") : t("release.health.masterOff")
              }
            />
            <Tile
              label={t("release.health.tasks")}
              value={String(h.tasks_open)}
              hint={t("release.health.tasksHint", { count: h.tasks_blocked })}
              warn={h.tasks_blocked > 0}
            />
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {links.map(([tab, key]) => (
            <Button key={tab} size="sm" variant="outline" onClick={() => onOpenTab(tab)}>
              {t(key)}
            </Button>
          ))}
        </div>
      </section>

      <section className={panel}>
        <h2 className="text-lg">{t("release.calendar.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("release.calendar.body")}</p>
        {comms.failed && (
          <p className="mt-3 text-sm text-destructive">{t("release.calendarFailed")}</p>
        )}
        {releases.map((rel) => (
          <div key={rel} className="mt-5">
            <h3 className="text-sm font-extrabold">{rel}</h3>
            {(comms.data ?? [])
              .filter((c) => c.release === rel)
              .map((c) => (
                <CommsRow key={`${c.id}-${nonce}`} row={c} onSaved={() => setNonce((n) => n + 1)} />
              ))}
          </div>
        ))}
        <div className="mt-6 grid gap-2 border-t border-border pt-4 sm:grid-cols-[1fr_130px_1.4fr_auto]">
          <Input
            value={adding.release}
            onChange={(e) => setAdding({ ...adding, release: e.target.value })}
            placeholder={t("release.add.release")}
            maxLength={120}
          />
          <select
            className={selectCls}
            value={adding.channel}
            onChange={(e) => setAdding({ ...adding, channel: e.target.value })}
            aria-label={t("release.add.channel")}
          >
            {COMMS_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {t(`release.channel.${c}`)}
              </option>
            ))}
          </select>
          <Input
            value={adding.title}
            onChange={(e) => setAdding({ ...adding, title: e.target.value })}
            placeholder={t("release.add.title")}
            maxLength={160}
          />
          <Button size="sm" onClick={() => void add()}>
            {t("release.add.cta")}
          </Button>
        </div>
      </section>
    </div>
  );
}
