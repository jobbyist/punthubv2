import type { SupabaseClient } from "@supabase/supabase-js";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { supabase } from "@/integrations/supabase/client";
import {
  GIVEAWAY_RETAILERS,
  adminSendGiveawayVoucher,
  isGiveawayRetailer,
  type GiveawayRetailer,
} from "@/lib/festive-campaign";
import { formatDateTime } from "@/lib/format";
import { syncLegalChangelog } from "@/lib/legal-review.functions";
import { fetchLeagueLimits } from "@/lib/leagues-data";
import {
  GIVEAWAY_STATUSES,
  LEGAL_STATUSES,
  MILESTONE_STATUSES,
  entriesForLeagueSize,
  metricValue,
  planDay,
  type GrowthMetrics,
} from "@/lib/growth-hub";

const db = supabase as unknown as SupabaseClient;
const panel = "card-surface p-5";
const selectCls = "h-9 border border-border bg-background px-2 text-sm";
const label = "text-[11px] font-bold uppercase text-muted-foreground";

type Milestone = {
  id: string;
  phase: string;
  title: string;
  metric: string | null;
  target: number | null;
  unit: string | null;
  due_date: string | null;
  status: (typeof MILESTONE_STATUSES)[number];
  source: "owner" | "proposed";
  note: string | null;
};
type LegalItem = {
  id: string;
  title: string;
  area: string;
  detail: string | null;
  priority: "low" | "medium" | "high";
  status: (typeof LEGAL_STATUSES)[number];
  counsel_notes: string | null;
  due_date: string | null;
  source_ref?: string | null;
};
type Giveaway = {
  id: string;
  month_start: string;
  title: string;
  prize_label: string;
  prize_value_cap_rand: number;
  status: (typeof GIVEAWAY_STATUSES)[number];
  min_picks: number;
  tier2_members: number;
  tier3_members: number;
  legal_item_id: string | null;
  require_verified: boolean;
  note: string | null;
  prize_options: string[];
};
type LeagueRow = {
  /** Set when the captain deleted it. Missing until migration 20261225204500 is applied. */
  deleted_at?: string | null;
  id: string;
  name: string;
  invite_code: string;
  captain: string | null;
  members: number;
  created_at: string;
  archived_at: string | null;
  origin?: string | null;
  expected_members?: number | null;
  max_members?: number | null;
  moved_at?: string | null;
  scoring_mode?: string;
  score_picks_7d?: number | null;
};
type EntryRow = {
  user_id: string;
  username: string;
  settled_picks: number;
  best_league_size: number;
  entries: number;
  excluded: boolean;
};

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

/** Admin > Growth & partnerships > Mini-Leagues & Growth. Every query and RPC is admin-only in the database. */
export function GrowthTab() {
  const { t } = useTranslation("admin");
  const [section, setSection] = useState<
    "overview" | "leagues" | "milestones" | "legal" | "giveaway"
  >("overview");
  const sections = ["overview", "leagues", "milestones", "legal", "giveaway"] as const;
  return (
    <div className="space-y-5">
      <section className={panel}>
        <h2 className="text-lg">{t("growth.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("growth.intro")}</p>
        <p className="mt-2 text-sm font-semibold">{t("growth.planDay", { day: planDay() })}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {sections.map((s) => (
            <Button
              key={s}
              size="sm"
              variant={section === s ? "default" : "outline"}
              onClick={() => setSection(s)}
            >
              {t(`growth.section.${s}`)}
            </Button>
          ))}
        </div>
      </section>
      {section === "overview" && <Overview />}
      {section === "leagues" && <Leagues />}
      {section === "milestones" && <Milestones />}
      {section === "legal" && <LegalReviews />}
      {section === "giveaway" && <Giveaways />}
    </div>
  );
}

function Loading({ failed }: { failed: boolean }) {
  const { t } = useTranslation("admin");
  return (
    <p className="text-sm text-muted-foreground">
      {failed ? t("growth.loadError") : t("growth.loading")}
    </p>
  );
}

function useMetrics(tick = 0) {
  return useAsync(() => rpc<GrowthMetrics>("admin_growth_metrics"), [tick]);
}

function Overview() {
  const { t } = useTranslation("admin");
  const { data: m, failed } = useMetrics();
  if (!m) return <Loading failed={failed} />;
  const kpis: [string, number][] = [
    ["members", m.members],
    ["wap", m.wap_last_week],
    ["wapNow", m.wap_this_week],
    ["wapScores", m.wap_last_week_incl_scores ?? 0],
    ["wapScoresNow", m.wap_this_week_incl_scores ?? 0],
    ["leaguesScore", m.leagues_score_mode ?? 0],
    ["scorePicks7", m.score_picks_7d ?? 0],
    ["scorePickers7", m.score_pickers_7d ?? 0],
    ["leaguesActive", m.leagues_active],
    ["qualified", m.qualified_leagues],
    ["leagueMembers", m.league_members],
    ["joins7", m.joins_7d],
    ["joins30", m.joins_30d],
    ["inviteJoins", m.invite_joins_30d],
    ["bonusAwards", m.bonus_awards_last_run],
  ];
  return (
    <section className={panel}>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map(([k, v]) => (
          <div key={k}>
            <dt className={label}>{t(`growth.kpi.${k}`)}</dt>
            <dd className="text-2xl font-bold tnum">{Number(v ?? 0)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-muted-foreground">
        {t("growth.sizes", {
          a: m.size_1_3,
          b: m.size_4_7,
          c: m.size_8_14,
          d: m.size_15_plus,
        })}
      </p>
    </section>
  );
}

function Leagues() {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const { data, failed } = useAsync(() => rpc<LeagueRow[]>("admin_leagues_list"), [tick]);
  const [open, setOpen] = useState<string | null>(null);
  const members = useAsync(
    () =>
      open
        ? rpc<{ user_id: string; username: string; role: string }[]>("admin_league_members", {
            p_league: open,
          })
        : Promise.resolve([]),
    [open, tick],
  );

  async function act(fn: string, args: Record<string, unknown>) {
    try {
      await rpc(fn, args);
      toast.success(t("growth.saved"));
      setTick((n) => n + 1);
    } catch (e) {
      console.error(fn, e);
      toast.error(t("growth.saveError"));
    }
  }

  if (!data) return <Loading failed={failed} />;
  return (
    <>
      <LeagueLimitsCard />
      <PublicLeagueForm onCreated={() => setTick((n) => n + 1)} />
      <section className={panel}>
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("growth.noLeagues")}</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {data.map((l) => (
              <li key={l.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {l.name}
                      {l.deleted_at
                        ? ` · ${t("growth.deletedByCaptain", { date: formatDateTime(l.deleted_at) })}`
                        : l.archived_at
                          ? ` · ${t("growth.archived")}`
                          : ""}
                      {!l.archived_at && isNearFull(l.members, l.max_members) && (
                        <span className="ml-2 border border-amber-500/30 bg-amber-500/5 px-1.5 py-0.5 text-[11px] font-bold uppercase text-amber-600">
                          {t("growth.nearFull")}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      @{l.captain ?? "?"} · {t("growth.leaguesCol.members")}: {l.members} ·{" "}
                      {formatDateTime(l.created_at)} · /l/{l.invite_code}
                      {l.scoring_mode === "score"
                        ? ` · ${t("growth.scoreMode", { count: l.score_picks_7d ?? 0 })}`
                        : ""}
                    </p>
                    {l.moved_at && (
                      <p className="text-xs text-muted-foreground">
                        {t("growth.poolMoved", {
                          origin: t(`growth.poolOrigin.${l.origin ?? "other"}`),
                          expected: l.expected_members ?? "?",
                          max: l.max_members ?? "?",
                        })}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setOpen(open === l.id ? null : l.id)}
                    >
                      {open === l.id ? t("growth.hideMembers") : t("growth.viewMembers")}
                    </Button>
                    {l.moved_at &&
                      (l.expected_members ?? 0) > (l.max_members ?? 0) &&
                      !l.archived_at && (
                        <Button
                          size="sm"
                          onClick={() =>
                            act("admin_league_set_cap", {
                              p_league: l.id,
                              p_max: l.expected_members,
                            })
                          }
                        >
                          {t("growth.raiseCap", { count: l.expected_members ?? 0 })}
                        </Button>
                      )}
                    {!l.archived_at && (
                      <CapEditor
                        current={l.max_members ?? null}
                        onSave={(max) =>
                          act("admin_league_set_cap", { p_league: l.id, p_max: max })
                        }
                      />
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => act("admin_league_regenerate_invite", { p_league: l.id })}
                    >
                      {t("growth.newInvite")}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        act("admin_league_set_archived", {
                          p_league: l.id,
                          p_archived: !l.archived_at,
                        })
                      }
                    >
                      {l.archived_at ? t("growth.unarchive") : t("growth.archive")}
                    </Button>
                  </div>
                </div>
                {open === l.id && (
                  <ul className="mt-2 space-y-1 border-l border-border pl-3">
                    {(members.data ?? []).map((m) => (
                      <li key={m.user_id} className="flex items-center justify-between gap-2">
                        <span>
                          @{m.username}{" "}
                          <span className="text-xs text-muted-foreground">{m.role}</span>
                        </span>
                        {m.role !== "captain" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              act("admin_league_remove_member", {
                                p_league: l.id,
                                p_user: m.user_id,
                              })
                            }
                          >
                            {t("growth.removeMember")}
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/** A league is near full at 90% of its cap. */
function isNearFull(members: number, max: number | null | undefined): boolean {
  return !!max && members >= Math.ceil(max * 0.9);
}

function CapEditor({ current, onSave }: { current: number | null; onSave: (max: number) => void }) {
  const { t } = useTranslation("admin");
  const [value, setValue] = useState(String(current ?? ""));
  const n = Number(value);
  const valid = Number.isInteger(n) && n >= 2 && n <= 2000 && n !== current;
  return (
    <span className="flex items-center gap-1">
      <Input
        type="number"
        min={2}
        max={2000}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label={t("growth.capLabel")}
        className="h-8 w-20"
      />
      <Button size="sm" variant="outline" disabled={!valid} onClick={() => onSave(n)}>
        {t("growth.setCap")}
      </Button>
    </span>
  );
}

function LeagueLimitsCard() {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const { data, failed } = useAsync(() => fetchLeagueLimits(), [tick]);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data) return <Loading failed={failed} />;
  const values = draft ?? {
    memberships: String(data.maxMemberships),
    captained: String(data.maxCaptained),
    members: String(data.defaultMaxMembers),
    bonus: String(data.bonusMaxLeagues),
  };
  const num = (k: string) => Number(values[k]);
  const valid =
    [num("memberships"), num("captained"), num("members"), num("bonus")].every(Number.isInteger) &&
    num("memberships") >= 1 &&
    num("memberships") <= 50 &&
    num("captained") >= 1 &&
    num("captained") <= num("memberships") &&
    num("members") >= 2 &&
    num("members") <= 2000 &&
    num("bonus") >= 1 &&
    num("bonus") <= num("memberships");

  async function save() {
    setBusy(true);
    try {
      await rpc("admin_set_league_limits", {
        p_max_memberships: num("memberships"),
        p_max_captained: num("captained"),
        p_default_max_members: num("members"),
        p_bonus_max_leagues: num("bonus"),
      });
      toast.success(t("growth.saved"));
      setDraft(null);
      setTick((n) => n + 1);
    } catch (e) {
      console.error("league limits", e);
      toast.error(t("growth.saveError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={panel}>
      <h3 className="text-base">{t("growth.limits.title")}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{t("growth.limits.body")}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-4">
        {(["memberships", "captained", "members", "bonus"] as const).map((k) => (
          <label key={k} className="grid gap-1">
            <span className={label}>{t(`growth.limits.${k}`)}</span>
            <Input
              type="number"
              value={values[k]}
              onChange={(e) => setDraft({ ...values, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {!valid && <p className="mt-2 text-xs text-destructive">{t("growth.limits.invalid")}</p>}
      <Button className="mt-3" disabled={busy || !valid || draft === null} onClick={save}>
        {t("growth.limits.save")}
      </Button>
    </section>
  );
}

function PublicLeagueForm({ onCreated }: { onCreated: () => void }) {
  const { t } = useTranslation("admin");
  const [name, setName] = useState("Puntr Festive League");
  const [start, setStart] = useState("2026-12-26");
  const [end, setEnd] = useState("2027-01-07");
  const [max, setMax] = useState("2000");
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    try {
      const c = await rpc<string>("admin_create_public_league", {
        p_name: name,
        p_season: "festive-2026",
        p_starts: `${start}T00:00:00+02:00`,
        p_ends: `${end}T23:59:59+02:00`,
        p_max: Number(max) || 2000,
      });
      setCode(c);
      onCreated();
    } catch (e) {
      console.error("public league", e);
      toast.error(t("growth.pub.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={panel}>
      <h3 className="text-base">{t("growth.pub.title")}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{t("growth.pub.body")}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-4">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          aria-label={t("growth.pub.name")}
        />
        <Input
          type="date"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          aria-label={t("growth.pub.start")}
        />
        <Input
          type="date"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          aria-label={t("growth.pub.end")}
        />
        <Input
          type="number"
          value={max}
          onChange={(e) => setMax(e.target.value)}
          aria-label={t("growth.pub.max")}
        />
      </div>
      <Button className="mt-3" disabled={busy || name.trim().length < 3} onClick={create}>
        {t("growth.pub.create")}
      </Button>
      {code && (
        <p className="mt-3 text-sm font-semibold" role="status">
          {t("growth.pub.created")} https://puntr.co.za/l/{code}
        </p>
      )}
    </section>
  );
}

function Milestones() {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const { data: metrics } = useMetrics();
  const { data, failed } = useAsync(async () => {
    const { data, error } = await db
      .from("growth_milestones")
      .select("id,phase,title,metric,target,unit,due_date,status,source,note")
      .order("sort_order");
    if (error) throw error;
    return data as Milestone[];
  }, [tick]);

  async function save(id: string, patch: Partial<Milestone>) {
    const { error } = await db
      .from("growth_milestones")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      console.error("milestone", error);
      toast.error(t("growth.saveError"));
    } else {
      toast.success(t("growth.saved"));
      setTick((n) => n + 1);
    }
  }

  if (!data) return <Loading failed={failed} />;
  const phases = [...new Set(data.map((m) => m.phase))];
  return (
    <div className="space-y-5">
      {phases.map((phase) => (
        <section key={phase} className={panel}>
          <h3 className="text-base">{phase}</h3>
          <ul className="mt-3 divide-y divide-border text-sm">
            {data
              .filter((m) => m.phase === phase)
              .map((m) => {
                const live = metricValue(metrics, m.metric);
                return (
                  <li key={m.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto]">
                    <div>
                      <p className="font-semibold">{m.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {m.target != null &&
                          `${t("growth.ms.target")}: ${m.target} ${m.unit ?? ""} · `}
                        {live != null && `${t("growth.ms.live")}: ${live} · `}
                        {m.due_date && `${t("growth.ms.due")}: ${m.due_date} · `}
                        {t(`growth.ms.${m.source}`)}
                      </p>
                      <Input
                        className="mt-1"
                        defaultValue={m.note ?? ""}
                        placeholder={t("growth.ms.note")}
                        maxLength={300}
                        onBlur={(e) =>
                          e.target.value !== (m.note ?? "") && save(m.id, { note: e.target.value })
                        }
                      />
                    </div>
                    <select
                      className={selectCls}
                      value={m.status}
                      onChange={(e) =>
                        save(m.id, { status: e.target.value as Milestone["status"] })
                      }
                    >
                      {MILESTONE_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {t(`growth.milestoneStatus.${s}`)}
                        </option>
                      ))}
                    </select>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function LegalReviews() {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const [filter, setFilter] = useState<"all" | (typeof LEGAL_STATUSES)[number]>("open");
  const [area, setArea] = useState("all");
  const synced = useRef(false);
  const { data, failed } = useAsync(async () => {
    if (!synced.current) {
      synced.current = true;
      try {
        const res = await syncLegalChangelog();
        if (res.added > 0) toast.success(t("growth.legal.imported", { count: res.added }));
      } catch (err) {
        console.error("legal sync", err);
      }
    }
    const { data, error } = await db
      .from("legal_review_items")
      .select("id,title,area,detail,priority,status,counsel_notes,due_date,source_ref")
      .order("sort_order");
    if (error) throw error;
    return data as LegalItem[];
  }, [tick]);

  async function save(id: string, patch: Partial<LegalItem> & { resolved_at?: string | null }) {
    const resolved = patch.status === "approved" || patch.status === "not_needed";
    const { error } = await db
      .from("legal_review_items")
      .update({
        ...patch,
        ...(patch.status ? { resolved_at: resolved ? new Date().toISOString() : null } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) {
      console.error("legal", error);
      toast.error(t("growth.saveError"));
    } else {
      toast.success(t("growth.saved"));
      setTick((n) => n + 1);
    }
  }

  if (!data) return <Loading failed={failed} />;
  const areas = Array.from(new Set(data.map((i) => i.area))).sort();
  const counts = Object.fromEntries(
    LEGAL_STATUSES.map((st) => [st, data.filter((i) => i.status === st).length]),
  ) as Record<(typeof LEGAL_STATUSES)[number], number>;
  const shown = data.filter(
    (i) => (filter === "all" || i.status === filter) && (area === "all" || i.area === area),
  );
  const csv = () => {
    const esc = (v: string | null) => `"${(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Title", "Area", "Priority", "Status", "Due", "Detail", "Counsel notes", "Source"],
    ]
      .concat(
        shown.map((i) => [
          i.title,
          i.area,
          i.priority,
          i.status,
          i.due_date ?? "",
          i.detail ?? "",
          i.counsel_notes ?? "",
          i.source_ref ?? "",
        ]),
      )
      .map((r) => r.map((c) => esc(c)).join(","));
    const url = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `puntr-counsel-review-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className={panel}>
      <p className="text-sm text-muted-foreground">{t("growth.legal.helper")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(["all", ...LEGAL_STATUSES] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`border px-3 py-1 text-xs font-semibold ${filter === st ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
          >
            {st === "all"
              ? t("growth.legal.all", { count: data.length })
              : `${t(`growth.legalStatus.${st}`)} (${counts[st]})`}
          </button>
        ))}
        <select
          className={selectCls}
          value={area}
          onChange={(e) => setArea(e.target.value)}
          aria-label={t("growth.legal.area")}
        >
          <option value="all">{t("growth.legal.allAreas")}</option>
          {areas.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <Button size="sm" variant="outline" onClick={csv}>
          {t("growth.legal.export")}
        </Button>
      </div>
      <ul className="mt-3 divide-y divide-border text-sm">
        {shown.map((i) => (
          <li key={i.id} className="space-y-2 py-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{i.title}</p>
                <p className="text-xs text-muted-foreground">
                  {i.area} · {t(`growth.priority.${i.priority}`)}
                </p>
                {i.detail && <p className="mt-1 text-muted-foreground">{i.detail}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="date"
                  className="h-9 w-40"
                  aria-label={t("growth.legal.due")}
                  defaultValue={i.due_date ?? ""}
                  onBlur={(e) =>
                    e.target.value !== (i.due_date ?? "") &&
                    save(i.id, { due_date: e.target.value || null })
                  }
                />
                <select
                  className={selectCls}
                  value={i.status}
                  onChange={(e) => save(i.id, { status: e.target.value as LegalItem["status"] })}
                >
                  {LEGAL_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {t(`growth.legalStatus.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Input
              defaultValue={i.counsel_notes ?? ""}
              placeholder={t("growth.legal.notes")}
              maxLength={500}
              onBlur={(e) =>
                e.target.value !== (i.counsel_notes ?? "") &&
                save(i.id, { counsel_notes: e.target.value })
              }
            />
          </li>
        ))}
        {shown.length === 0 && (
          <li className="py-3 text-muted-foreground">{t("growth.legal.none")}</li>
        )}
      </ul>
    </section>
  );
}

function Giveaways() {
  const { t } = useTranslation("admin");
  const { t: tl } = useTranslation("leagues");
  const [tick, setTick] = useState(0);
  const { data, failed } = useAsync(async () => {
    const [g, l] = await Promise.all([
      db.from("giveaways").select("*").order("month_start", { ascending: false }),
      db.from("legal_review_items").select("id,status"),
    ]);
    if (g.error) throw g.error;
    return {
      giveaways: g.data as Giveaway[],
      legal: new Map(
        ((l.data ?? []) as { id: string; status: string }[]).map((x) => [x.id, x.status]),
      ),
    };
  }, [tick]);
  const [selected, setSelected] = useState<string | null>(null);
  const gv = data?.giveaways.find((g) => g.id === (selected ?? data.giveaways[0]?.id));

  if (!data || !gv) return <Loading failed={failed || (!!data && !gv)} />;
  const approved = data.legal.get(gv.legal_item_id ?? "") === "approved";

  async function setStatus(status: string) {
    try {
      await rpc("admin_set_giveaway_status", { p_giveaway: gv!.id, p_status: status });
      toast.success(t("growth.saved"));
      setTick((n) => n + 1);
    } catch (e) {
      console.error("giveaway status", e);
      toast.error(t("growth.gv.blocked"));
    }
  }

  return (
    <div className="space-y-5">
      <section className={panel}>
        <p className="text-sm text-muted-foreground">{t("growth.gv.intro")}</p>
        {data.giveaways.length > 1 && (
          <select
            className={`${selectCls} mt-3`}
            value={gv.id}
            onChange={(e) => setSelected(e.target.value)}
          >
            {data.giveaways.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        )}
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className={label}>{t("growth.gv.month")}</dt>
            <dd>{gv.month_start}</dd>
          </div>
          <div>
            <dt className={label}>{t("growth.gv.prize")}</dt>
            <dd>
              R{gv.prize_value_cap_rand}:{" "}
              {(gv.prize_options ?? []).map((o) => tl(`giveaway.retailer.${o}`)).join(", ")}
            </dd>
          </div>
          <div>
            <dt className={label}>{t("growth.gv.status")}</dt>
            <dd className="font-semibold">{t(`growth.giveawayStatus.${gv.status}`)}</dd>
          </div>
          <div>
            <dt className={label}>{t("growth.gv.minPicks")}</dt>
            <dd className="tnum">{gv.min_picks}</dd>
          </div>
        </dl>
        <p className="mt-3 text-sm">
          {t("growth.gv.tiers", { t2: gv.tier2_members, t3: gv.tier3_members })}
        </p>
        {!approved && gv.status !== "drawn" && (
          <p className="mt-2 text-sm font-semibold text-destructive">{t("growth.gv.blocked")}</p>
        )}
        {gv.status !== "drawn" && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={label}>{t("growth.gv.setStatus")}</span>
            {GIVEAWAY_STATUSES.filter((s) => s !== "drawn").map((s) => (
              <Button
                key={s}
                size="sm"
                variant={gv.status === s ? "default" : "outline"}
                disabled={gv.status === s}
                onClick={() => setStatus(s)}
              >
                {t(`growth.giveawayStatus.${s}`)}
              </Button>
            ))}
          </div>
        )}
      </section>
      {gv.status !== "drawn" && <GiveawaySettings gv={gv} onSaved={() => setTick((n) => n + 1)} />}
      <GiveawayEntries gv={gv} approved={approved} onChange={() => setTick((n) => n + 1)} />
    </div>
  );
}

function GiveawaySettings({ gv, onSaved }: { gv: Giveaway; onSaved: () => void }) {
  const { t } = useTranslation("admin");
  const [minPicks, setMinPicks] = useState(String(gv.min_picks));
  const [t2, setT2] = useState(String(gv.tier2_members));
  const [t3, setT3] = useState(String(gv.tier3_members));
  const [verified, setVerified] = useState(gv.require_verified);
  const [options, setOptions] = useState<string[]>(gv.prize_options ?? [...GIVEAWAY_RETAILERS]);
  const { t: tl } = useTranslation("leagues");

  async function save() {
    const { error } = await db
      .from("giveaways")
      .update({
        min_picks: Math.min(200, Math.max(3, Number(minPicks) || 15)),
        tier2_members: Math.max(4, Number(t2) || 8),
        tier3_members: Math.max(4, Number(t3) || 15),
        require_verified: verified,
        prize_options: GIVEAWAY_RETAILERS.filter((r) => options.includes(r)),
        updated_at: new Date().toISOString(),
      })
      .eq("id", gv.id);
    if (error) {
      console.error("giveaway rules", error);
      toast.error(t("growth.saveError"));
    } else {
      toast.success(t("growth.saved"));
      onSaved();
    }
  }

  return (
    <section className={panel}>
      <h3 className="text-base">{t("growth.gv.settings.title")}</h3>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <label className="text-sm">
          <span className={label}>{t("growth.gv.minPicks")}</span>
          <Input type="number" value={minPicks} onChange={(e) => setMinPicks(e.target.value)} />
        </label>
        <label className="text-sm">
          <span className={label}>{t("growth.gv.settings.tier2")}</span>
          <Input type="number" value={t2} onChange={(e) => setT2(e.target.value)} />
        </label>
        <label className="text-sm">
          <span className={label}>{t("growth.gv.settings.tier3")}</span>
          <Input type="number" value={t3} onChange={(e) => setT3(e.target.value)} />
        </label>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t("growth.gv.settings.flat")}</p>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={verified}
          onChange={(e) => setVerified(e.target.checked)}
        />
        <span>
          <span className="font-semibold">{t("growth.gv.settings.verified")}</span>
          <span className="block text-xs text-muted-foreground">
            {t("growth.gv.settings.verifiedHelp")}
          </span>
        </span>
      </label>
      <fieldset className="mt-3">
        <legend className={label}>{t("growth.gv.settings.retailers")}</legend>
        <div className="mt-1 flex flex-wrap gap-4">
          {GIVEAWAY_RETAILERS.map((r) => (
            <label key={r} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={options.includes(r)}
                disabled={options.length === 1 && options.includes(r)}
                onChange={(e) =>
                  setOptions((cur) => (e.target.checked ? [...cur, r] : cur.filter((x) => x !== r)))
                }
              />
              {tl(`giveaway.retailer.${r}`)}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("growth.gv.settings.retailersHelp", { value: gv.prize_value_cap_rand })}
        </p>
      </fieldset>
      <Button className="mt-3" size="sm" disabled={options.length === 0} onClick={save}>
        {t("growth.gv.settings.save")}
      </Button>
    </section>
  );
}

function GiveawayEntries({
  gv,
  approved,
  onChange,
}: {
  gv: Giveaway;
  approved: boolean;
  onChange: () => void;
}) {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const { data, failed } = useAsync(async () => {
    const [entries, draw] = await Promise.all([
      rpc<EntryRow[]>("admin_giveaway_entries", { p_giveaway: gv.id }),
      db
        .from("giveaway_draws")
        .select("id,drawn_at,witness,snapshot,winner_user_id,voucher_choice,voucher_sent_at")
        .eq("giveaway_id", gv.id)
        .maybeSingle(),
    ]);
    return {
      entries,
      draw: draw.data as {
        id: string;
        voucher_choice: string | null;
        voucher_sent_at: string | null;
        drawn_at: string;
        witness: string;
        snapshot: { user_id: string; username: string }[];
        winner_user_id: string | null;
      } | null,
    };
  }, [gv.id, tick, gv.status]);
  const [witness, setWitness] = useState("");
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    username: string;
    email: string;
    entries_total: number;
  } | null>(null);

  if (!data) return <Loading failed={failed} />;
  const active = data.entries.filter((e) => !e.excluded);
  const totalEntries = active.reduce((n, e) => n + e.entries, 0);
  const monthOver = Date.now() >= new Date(gv.month_start).getTime() + 31 * 86_400_000 - 86_400_000;
  const canRun =
    !data.draw &&
    approved &&
    (gv.status === "open" || gv.status === "closed") &&
    monthOver &&
    witness.trim().length >= 2 &&
    confirm === "DRAW" &&
    totalEntries > 0;

  async function toggle(e: EntryRow) {
    try {
      if (e.excluded) {
        const { error } = await db
          .from("giveaway_exclusions")
          .delete()
          .eq("giveaway_id", gv.id)
          .eq("user_id", e.user_id);
        if (error) throw error;
      } else {
        const reason = window.prompt(t("growth.gv.excludeReason"));
        if (!reason?.trim()) return;
        const { error } = await db
          .from("giveaway_exclusions")
          .insert({ giveaway_id: gv.id, user_id: e.user_id, reason: reason.trim() });
        if (error) throw error;
      }
      setTick((n) => n + 1);
    } catch (err) {
      console.error("exclusion", err);
      toast.error(t("growth.saveError"));
    }
  }

  async function run() {
    setBusy(true);
    try {
      const res = await rpc<{ username: string; email: string; entries_total: number }>(
        "admin_run_giveaway_draw",
        { p_giveaway: gv.id, p_witness: witness, p_note: note.trim() || null },
      );
      setResult(res);
      setConfirm("");
      onChange();
      setTick((n) => n + 1);
    } catch (err) {
      const msg = String((err as { message?: string }).message ?? "");
      const key = [
        "legal_not_approved",
        "month_not_over",
        "not_open",
        "already_drawn",
        "witness_required",
        "no_entries",
      ].find((k) => msg.includes(k));
      toast.error(t(`growth.gv.error.${key ?? "failed"}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className={panel}>
        <h3 className="text-base">{t("growth.gv.entries")}</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("growth.gv.entriesTotal", { people: active.length, entries: totalEntries })}
        </p>
        {data.entries.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t("growth.gv.noEntries")}</p>
        ) : (
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-xs uppercase text-muted-foreground">
              <tr>
                <th>{t("growth.gv.col.member")}</th>
                <th className="text-right">{t("growth.gv.col.picks")}</th>
                <th className="text-right">{t("growth.gv.col.league")}</th>
                <th className="text-right">{t("growth.gv.col.entries")}</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.entries.map((e) => (
                <tr key={e.user_id} className={e.excluded ? "opacity-50" : undefined}>
                  <td className="py-2">@{e.username}</td>
                  <td className="text-right tnum">{e.settled_picks}</td>
                  <td className="text-right tnum">{e.best_league_size}</td>
                  <td className="text-right tnum">
                    {e.excluded
                      ? t("growth.gv.col.excluded")
                      : entriesForLeagueSize(
                          e.best_league_size,
                          gv.tier2_members,
                          gv.tier3_members,
                        )}
                  </td>
                  <td className="text-right">
                    {!data.draw && (
                      <Button size="sm" variant="ghost" onClick={() => toggle(e)}>
                        {e.excluded ? t("growth.gv.include") : t("growth.gv.exclude")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={panel}>
        <h3 className="text-base">{t("growth.gv.drawTitle")}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{t("growth.gv.drawBody")}</p>
        {data.draw ? (
          <p className="mt-3 text-sm font-semibold">
            {t("growth.gv.alreadyDrawn", {
              date: formatDateTime(data.draw.drawn_at),
              witness: data.draw.witness,
              username:
                data.draw.snapshot.find((s) => s.user_id === data.draw!.winner_user_id)?.username ??
                "?",
            })}
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            <Input
              value={witness}
              onChange={(e) => setWitness(e.target.value)}
              placeholder={t("growth.gv.witness")}
              maxLength={120}
            />
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("growth.gv.note")}
              maxLength={300}
            />
            <Input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder={t("growth.gv.confirm")}
            />
            <Button disabled={!canRun || busy} onClick={run}>
              {busy ? t("growth.gv.running") : t("growth.gv.run")}
            </Button>
          </div>
        )}
        {result && (
          <div className="mt-4 border border-primary p-4 text-sm" role="status">
            <p className="font-bold uppercase text-primary">{t("growth.gv.winner")}</p>
            <p className="mt-1 text-lg font-bold">
              {t("growth.gv.winnerLine", {
                username: result.username,
                email: result.email,
                entries: result.entries_total,
              })}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">{t("growth.gv.afterDraw")}</p>
          </div>
        )}
      </section>
      {data.draw?.winner_user_id && (
        <GiveawayVoucherPanel
          draw={data.draw}
          options={(gv.prize_options ?? []).filter(isGiveawayRetailer)}
          username={
            data.draw.snapshot.find((s) => s.user_id === data.draw!.winner_user_id)?.username ?? "?"
          }
          onSent={() => setTick((n) => n + 1)}
        />
      )}
    </>
  );
}

function GiveawayVoucherPanel({
  draw,
  options,
  username,
  onSent,
}: {
  draw: { id: string; voucher_choice: string | null; voucher_sent_at: string | null };
  options: GiveawayRetailer[];
  username: string;
  onSent: () => void;
}) {
  const { t } = useTranslation("admin");
  const { t: tl } = useTranslation("leagues");
  const [choice, setChoice] = useState<string>(draw.voucher_choice ?? "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const name = (r: string | null) =>
    r && isGiveawayRetailer(r) ? tl(`giveaway.retailer.${r}`) : "";

  async function send() {
    setBusy(true);
    try {
      const status = await adminSendGiveawayVoucher(
        draw.id,
        code.trim(),
        isGiveawayRetailer(choice) && choice !== draw.voucher_choice ? choice : null,
      );
      if (status === "sent") {
        toast.success(t("growth.gv.voucher.done"));
        setCode("");
        onSent();
      } else {
        const key = ["no_choice", "invalid_code", "already_sent", "invalid"].find(
          (k) => k === status,
        );
        toast.error(t(`growth.gv.voucher.error.${key ?? "failed"}`));
      }
    } catch (err) {
      console.error("giveaway voucher", err);
      toast.error(t("growth.gv.voucher.error.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={panel}>
      <h3 className="text-base">{t("growth.gv.voucher.title")}</h3>
      {draw.voucher_sent_at ? (
        <p className="mt-2 text-sm font-semibold">
          {t("growth.gv.voucher.sent", {
            voucher: name(draw.voucher_choice),
            date: formatDateTime(draw.voucher_sent_at),
          })}
        </p>
      ) : (
        <div className="mt-2 space-y-2">
          <p className="text-sm">
            {draw.voucher_choice
              ? t("growth.gv.voucher.picked", { username, voucher: name(draw.voucher_choice) })
              : t("growth.gv.voucher.waiting", { username })}
          </p>
          <label className="block text-sm">
            <span className={label}>{t("growth.gv.voucher.retailer")}</span>
            <select
              className={`${selectCls} mt-1 block`}
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
            >
              <option value="" />
              {options.map((o) => (
                <option key={o} value={o}>
                  {name(o)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className={label}>{t("growth.gv.voucher.code")}</span>
            <Input value={code} onChange={(e) => setCode(e.target.value)} maxLength={120} />
          </label>
          <Button size="sm" disabled={busy || !choice || code.trim().length < 4} onClick={send}>
            {busy ? t("growth.gv.voucher.sending") : t("growth.gv.voucher.send")}
          </Button>
        </div>
      )}
    </section>
  );
}
