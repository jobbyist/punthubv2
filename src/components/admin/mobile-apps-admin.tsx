import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatDateTime, saDayKey } from "@/lib/format";
import {
  ANDROID_TARGET_DATE,
  APPROACH,
  COMPLIANCE,
  IOS_TARGET_DATE,
  ITEM_KINDS,
  KIND_LABEL,
  NORTH_STAR_GATE_DATE,
  PHASE_1_REVIEW_DATE,
  PLAN_DOC_URL,
  PLAN_SUMMARY,
  PLAN_WRITTEN,
  PLATFORM_LABEL,
  PLATFORMS,
  RISKS,
  STATUS_LABEL,
  STATUSES,
  gateMet,
  isOverdue,
  itemsFor,
  marchGateChecks,
  phase1Checks,
  progress,
  type GateCheck,
  type GateInput,
  type ItemKind,
  type ItemStatus,
  type Platform,
  type PlanItem,
} from "@/lib/mobile-apps/plan";

const panel = "card-surface p-5";
const select =
  "h-9 border border-input bg-background px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
const db = supabase as unknown as SupabaseClient;
const COLUMNS =
  "id, kind, platform, title, detail, owner, status, decision, notes, due_on, sort, updated_at";

const STATUS_CLASS: Record<ItemStatus, string> = {
  todo: "border-border bg-card text-muted-foreground",
  in_progress: "border-primary/40 bg-primary/10 text-primary",
  blocked: "border-destructive/40 bg-destructive/10 text-destructive",
  done: "border-primary bg-primary text-primary-foreground",
  skipped: "border-border bg-muted text-muted-foreground",
};

type NorthStarPayload = {
  weekly: { complete: boolean; wap: number }[];
  retention: { w1_cohort: number; w1_any: number; w4_cohort: number; w4_any: number };
  activation: { activated: number; matured: number };
  baseline: { humans: number; private_leagues: number; push_subscribers: number };
};

function toGateInput(p: NorthStarPayload): GateInput {
  const lastComplete = [...p.weekly].reverse().find((w) => w.complete);
  return {
    lastCompleteWap: lastComplete?.wap ?? 0,
    humans: p.baseline.humans,
    activated: p.activation.activated,
    matured: p.activation.matured,
    privateLeagues: p.baseline.private_leagues,
    pushSubscribers: p.baseline.push_subscribers,
    w1Any: p.retention.w1_any,
    w1Cohort: p.retention.w1_cohort,
    w4Any: p.retention.w4_any,
    w4Cohort: p.retention.w4_cohort,
  };
}

/** Admin > Mobile Apps: the Android and iOS plan, its live release gates and an editable tracker. Admins only (RLS). */
export function MobileAppsTab() {
  return (
    <div className="space-y-5">
      <section className={panel}>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Native app plan · written {formatDate(PLAN_WRITTEN)}
        </p>
        <h2 className="mt-1 text-lg">Mobile Apps: Android first, then iOS</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Google Play target {formatDate(ANDROID_TARGET_DATE)}, App Store target{" "}
          {formatDate(IOS_TARGET_DATE)}. Each release waits for its gate in the 13 Dec strategy
          report.{" "}
          <a
            href={PLAN_DOC_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            Open the full plan
          </a>{" "}
          (a private Claude doc in the owner's account; everything an admin needs is on this tab).
        </p>
        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm">
          {PLAN_SUMMARY.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
      <GatesPanel />
      <Tracker />
      <ReferenceTables />
    </div>
  );
}

function GatesPanel() {
  const [input, setInput] = useState<GateInput | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    void (async () => {
      const { data, error: err } = await db.rpc("admin_north_star_panel", { p_weeks: 8 });
      if (err || !data) return setError(true);
      setInput(toGateInput(data as NorthStarPayload));
    })();
  }, []);

  return (
    <section className={panel}>
      <h2 className="text-lg">Release gates</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Live from the North Star measurement (humans only, AI profiles and admins excluded).
      </p>
      {error && <p className="mt-3 text-sm text-destructive">Could not load the gate numbers.</p>}
      {!error && !input && <p className="mt-3 text-sm text-muted-foreground">Loading…</p>}
      {input && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <GateCard
            title="Phase 1 review: Google Play release"
            date={PHASE_1_REVIEW_DATE}
            checks={phase1Checks(input)}
          />
          <GateCard
            title="13 Mar gate: App Store submission"
            date={NORTH_STAR_GATE_DATE}
            checks={marchGateChecks(input)}
          />
        </div>
      )}
    </section>
  );
}

function GateCard({ title, date, checks }: { title: string; date: string; checks: GateCheck[] }) {
  const met = gateMet(checks);
  return (
    <div className="border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">{formatDate(date)}</p>
        </div>
        <span
          className={`inline-flex border px-2 py-0.5 text-xs font-semibold ${
            met ? STATUS_CLASS.done : STATUS_CLASS.blocked
          }`}
        >
          {met ? "Gate met" : "Not met yet"}
        </span>
      </div>
      <table className="mt-3 w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="py-1 pr-2">Measure</th>
            <th className="py-1 pr-2">Now</th>
            <th className="py-1">Target</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((c) => (
            <tr key={c.label} className="border-t border-border">
              <td className="py-1.5 pr-2">{c.label}</td>
              <td
                className={`py-1.5 pr-2 font-semibold tabular-nums ${
                  c.met === false ? "text-destructive" : c.met ? "text-primary" : ""
                }`}
              >
                {c.actual === null ? "No data yet" : `${c.actual}${c.unit}`}
              </td>
              <td className="py-1.5 tabular-nums text-muted-foreground">
                {c.target}
                {c.unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Tracker() {
  const [items, setItems] = useState<PlanItem[] | null>(null);
  const [error, setError] = useState(false);
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [status, setStatus] = useState<ItemStatus | "open" | "all">("all");

  const load = useCallback(async () => {
    const { data, error: err } = await db
      .from("mobile_app_plan_items")
      .select(COLUMNS)
      .order("sort", { ascending: true })
      .order("created_at", { ascending: true });
    setError(Boolean(err));
    setItems(err ? null : ((data ?? []) as PlanItem[]));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const today = saDayKey(new Date());
  const visible = useMemo(() => {
    const list = itemsFor(items ?? [], platform);
    if (status === "all") return list;
    if (status === "open") return list.filter((i) => i.status !== "done" && i.status !== "skipped");
    return list.filter((i) => i.status === status);
  }, [items, platform, status]);

  const replace = (next: PlanItem) =>
    setItems((prev) => (prev ?? []).map((i) => (i.id === next.id ? next : i)));
  const remove = (id: string) => setItems((prev) => (prev ?? []).filter((i) => i.id !== id));

  return (
    <section className={panel}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg">Implementation tracker</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Decisions, accounts, gates and build steps for both apps. Changes save for every admin.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="text-xs font-semibold text-muted-foreground">
            Platform
            <select
              className={`${select} ml-2`}
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform | "all")}
            >
              <option value="all">All</option>
              <option value="android">Android</option>
              <option value="ios">iOS</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            Status
            <select
              className={`${select} ml-2`}
              value={status}
              onChange={(e) => setStatus(e.target.value as ItemStatus | "open" | "all")}
            >
              <option value="all">All</option>
              <option value="open">Open</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {items && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {(["android", "ios", "all"] as const).map((p) => {
            const pr = progress(itemsFor(items, p));
            const overdue = itemsFor(items, p).filter((i) => isOverdue(i, today)).length;
            return (
              <div key={p} className="border border-border p-3">
                <p className="text-[11px] uppercase text-muted-foreground">
                  {p === "all" ? "Whole plan" : PLATFORM_LABEL[p]}
                </p>
                <p className="font-display text-2xl font-extrabold tabular-nums">
                  {pr.done}/{pr.total} done
                </p>
                <p className="text-xs text-muted-foreground">
                  {overdue > 0 ? `${overdue} past due` : "Nothing past due"}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {error && <p className="mt-4 text-sm text-destructive">Could not load the tracker.</p>}
      {!error && !items && <p className="mt-4 text-sm text-muted-foreground">Loading…</p>}

      {items &&
        ITEM_KINDS.map((kind) => {
          const rows = visible.filter((i) => i.kind === kind);
          if (rows.length === 0) return null;
          return (
            <div key={kind} className="mt-6">
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                {KIND_LABEL[kind]}
              </h3>
              <ul className="mt-2 divide-y divide-border border border-border">
                {rows.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    today={today}
                    onSaved={replace}
                    onDeleted={remove}
                  />
                ))}
              </ul>
            </div>
          );
        })}

      {items && <AddItem onAdded={(i) => setItems((prev) => [...(prev ?? []), i])} />}
    </section>
  );
}

function ItemRow({
  item,
  today,
  onSaved,
  onDeleted,
}: {
  item: PlanItem;
  today: string;
  onSaved: (item: PlanItem) => void;
  onDeleted: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({
    decision: item.decision ?? "",
    notes: item.notes ?? "",
    due_on: item.due_on ?? "",
    owner: item.owner,
  });
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const overdue = isOverdue(item, today);

  // Keep the edit fields in step with the saved row (after a save, or a change by another admin).
  useEffect(() => {
    setDraft({
      decision: item.decision ?? "",
      notes: item.notes ?? "",
      due_on: item.due_on ?? "",
      owner: item.owner,
    });
  }, [item.updated_at, item.decision, item.notes, item.due_on, item.owner]);

  async function save(patch: Partial<PlanItem>) {
    setSaving(true);
    const { data, error } = await db
      .from("mobile_app_plan_items")
      .update(patch)
      .eq("id", item.id)
      .select(COLUMNS)
      .single();
    setSaving(false);
    if (error || !data) return void toast.error("Could not save. Try again.");
    onSaved(data as PlanItem);
    toast.success("Saved");
  }

  async function del() {
    const { error } = await db.from("mobile_app_plan_items").delete().eq("id", item.id);
    if (error) return void toast.error("Could not delete. Try again.");
    onDeleted(item.id);
  }

  return (
    <li className="p-3">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <button
            type="button"
            className="text-left text-sm font-semibold hover:underline"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
          >
            {item.title}
          </button>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
            <span>{PLATFORM_LABEL[item.platform]}</span>
            <span>{item.owner === "owner" ? "Owner" : "Claude"}</span>
            {item.due_on && (
              <span className={overdue ? "font-semibold text-destructive" : undefined}>
                Due {formatDate(item.due_on)}
                {overdue ? " (past due)" : ""}
              </span>
            )}
            {item.kind === "decision" && item.decision && (
              <span className="text-foreground">Decided: {item.decision}</span>
            )}
          </p>
        </div>
        <select
          aria-label={`Status of ${item.title}`}
          className={`${select} ${STATUS_CLASS[item.status]}`}
          value={item.status}
          disabled={saving}
          onChange={(e) => void save({ status: e.target.value as ItemStatus })}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>

      {open && (
        <div className="mt-3 space-y-3 border-t border-border pt-3">
          {item.detail && <p className="text-sm text-muted-foreground">{item.detail}</p>}
          {item.kind === "decision" && (
            <label className="block text-xs font-semibold text-muted-foreground">
              Decision
              <Textarea
                className="mt-1"
                rows={2}
                value={draft.decision}
                maxLength={1000}
                onChange={(e) => setDraft({ ...draft, decision: e.target.value })}
              />
            </label>
          )}
          <label className="block text-xs font-semibold text-muted-foreground">
            Notes
            <Textarea
              className="mt-1"
              rows={2}
              value={draft.notes}
              maxLength={2000}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            />
          </label>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs font-semibold text-muted-foreground">
              Due
              <Input
                type="date"
                className="mt-1 w-40"
                value={draft.due_on}
                onChange={(e) => setDraft({ ...draft, due_on: e.target.value })}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              Owner
              <select
                className={`${select} mt-1 block`}
                value={draft.owner}
                onChange={(e) => setDraft({ ...draft, owner: e.target.value as PlanItem["owner"] })}
              >
                <option value="owner">Owner</option>
                <option value="claude">Claude</option>
              </select>
            </label>
            <Button
              size="sm"
              disabled={saving}
              onClick={() =>
                void save({
                  decision:
                    item.kind === "decision" ? draft.decision.trim() || null : item.decision,
                  notes: draft.notes.trim() || null,
                  due_on: draft.due_on || null,
                  owner: draft.owner,
                })
              }
            >
              Save
            </Button>
            {confirmDelete ? (
              <>
                <Button size="sm" variant="destructive" onClick={() => void del()}>
                  Delete item
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </Button>
              </>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Last updated {formatDateTime(item.updated_at)}
          </p>
        </div>
      )}
    </li>
  );
}

function AddItem({ onAdded }: { onAdded: (item: PlanItem) => void }) {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<ItemKind>("step");
  const [platform, setPlatform] = useState<Platform>("android");
  const [owner, setOwner] = useState<PlanItem["owner"]>("claude");
  const [due, setDue] = useState("");
  const [saving, setSaving] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) return void toast.error("Give the item a title.");
    setSaving(true);
    const { data, error } = await db
      .from("mobile_app_plan_items")
      .insert({ title: title.trim(), kind, platform, owner, due_on: due || null, sort: 900 })
      .select(COLUMNS)
      .single();
    setSaving(false);
    if (error || !data) return void toast.error("Could not add the item. Try again.");
    onAdded(data as PlanItem);
    setTitle("");
    setDue("");
  }

  return (
    <form onSubmit={(e) => void add(e)} className="mt-6 border-t border-border pt-4">
      <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
        Add an item
      </h3>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <Input
          aria-label="Title"
          placeholder="What needs doing"
          className="w-full sm:w-72"
          value={title}
          maxLength={160}
          onChange={(e) => setTitle(e.target.value)}
        />
        <select
          aria-label="Type"
          className={select}
          value={kind}
          onChange={(e) => setKind(e.target.value as ItemKind)}
        >
          {ITEM_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
        <select
          aria-label="Platform"
          className={select}
          value={platform}
          onChange={(e) => setPlatform(e.target.value as Platform)}
        >
          {PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {PLATFORM_LABEL[p]}
            </option>
          ))}
        </select>
        <select
          aria-label="Owner"
          className={select}
          value={owner}
          onChange={(e) => setOwner(e.target.value as PlanItem["owner"])}
        >
          <option value="owner">Owner</option>
          <option value="claude">Claude</option>
        </select>
        <Input
          aria-label="Due"
          type="date"
          className="w-40"
          value={due}
          onChange={(e) => setDue(e.target.value)}
        />
        <Button type="submit" size="sm" disabled={saving}>
          Add
        </Button>
      </div>
    </form>
  );
}

function ReferenceTables() {
  return (
    <section className={panel}>
      <h2 className="text-lg">Reference</h2>
      <details className="mt-3" open>
        <summary className="cursor-pointer text-sm font-semibold">Wrapper approach</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-2 pr-3">Option</th>
                <th className="py-2 pr-3">Android</th>
                <th className="py-2 pr-3">iOS</th>
                <th className="py-2">Verdict</th>
              </tr>
            </thead>
            <tbody>
              {APPROACH.map((r) => (
                <tr key={r.option} className="border-b border-border align-top last:border-0">
                  <th scope="row" className="py-2 pr-3 font-semibold">
                    {r.option}
                  </th>
                  <td className="py-2 pr-3">{r.android}</td>
                  <td className="py-2 pr-3">{r.ios}</td>
                  <td className="py-2 font-semibold">{r.verdict}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold">Store compliance</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-2 pr-3">Area</th>
                <th className="py-2 pr-3">Store rule</th>
                <th className="py-2">What Puntr does</th>
              </tr>
            </thead>
            <tbody>
              {COMPLIANCE.map((r) => (
                <tr key={r.area} className="border-b border-border align-top last:border-0">
                  <th scope="row" className="py-2 pr-3 font-semibold">
                    {r.area}
                  </th>
                  <td className="py-2 pr-3">{r.rule}</td>
                  <td className="py-2">{r.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold">Risks</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-2 pr-3">Risk</th>
                <th className="py-2 pr-3">Likelihood</th>
                <th className="py-2">Mitigation</th>
              </tr>
            </thead>
            <tbody>
              {RISKS.map((r) => (
                <tr key={r.risk} className="border-b border-border align-top last:border-0">
                  <th scope="row" className="py-2 pr-3 font-semibold">
                    {r.risk}
                  </th>
                  <td className="py-2 pr-3">{r.likelihood}</td>
                  <td className="py-2">{r.mitigation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
