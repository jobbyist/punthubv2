import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useAsync } from "@/hooks/use-async";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import {
  adminFeedbackOverview,
  adminUpdateFeedback,
  adminUpdateFeedbackRoadmap,
  type FeedbackItem,
} from "@/lib/admin-feedback.functions";

const panel = "card-surface p-5";
const statuses = ["new", "under_review", "in_progress", "resolved", "closed"] as const;
const priorities = ["low", "normal", "high", "urgent"] as const;
const pretty = (s: string) => s.replaceAll("_", " ");
export function FeedbackOperationsTab() {
  const [tick, setTick] = useState(0);
  const { data, loading, failed } = useAsync(() => adminFeedbackOverview(), [tick]);
  const [filter, setFilter] = useState("open");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [status, setStatus] = useState<(typeof statuses)[number]>("under_review");
  const [priority, setPriority] = useState<(typeof priorities)[number]>("normal");
  const [assignee, setAssignee] = useState("");
  const [publicMessage, setPublicMessage] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const selected = data?.items.find((i) => i.id === selectedId) ?? null;
  const filtered = useMemo(
    () =>
      (data?.items ?? []).filter((i) => {
        if (filter === "open" && ["resolved", "closed"].includes(i.status)) return false;
        if (filter !== "all" && filter !== "open" && i.category !== filter) return false;
        const q = query.toLowerCase();
        return (
          !q ||
          [i.subject, i.message ?? "", i.name ?? "", i.email ?? "", i.id]
            .join(" ")
            .toLowerCase()
            .includes(q)
        );
      }),
    [data, filter, query],
  );
  function choose(item: FeedbackItem) {
    setSelectedId(item.id);
    setStatus(item.status);
    setPriority(item.priority);
    setAssignee(item.assignedTo ?? "");
    setPublicMessage("");
    setInternalNote("");
    setResolutionNote(item.resolutionNote ?? "");
  }
  async function save() {
    if (!selected) return;
    setBusy(true);
    try {
      const r = await adminUpdateFeedback({
        data: {
          id: selected.id,
          status,
          priority,
          assignedTo: assignee || null,
          publicMessage,
          internalNote,
          resolutionNote,
          notifyUser:
            notify &&
            (!!publicMessage.trim() || !!resolutionNote.trim() || status !== selected.status),
        },
      });
      if (r.ok) {
        toast.success("Feedback record updated");
        setTick((n) => n + 1);
        setPublicMessage("");
        setInternalNote("");
      } else toast.error("Unable to update this record");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }
  async function saveRoadmap(
    id: string,
    patch: {
      status?: "under_review" | "planned" | "in_progress" | "shipped" | "declined";
      priority?: "low" | "normal" | "high" | "urgent";
      impactScore?: number;
      publicUpdate?: string;
    },
  ) {
    try {
      const r = await adminUpdateFeedbackRoadmap({ data: { id, ...patch } });
      if (r.ok) {
        toast.success("Roadmap item updated");
        setTick((n) => n + 1);
      } else toast.error("Roadmap update failed");
    } catch {
      toast.error("Roadmap update failed");
    }
  }
  return (
    <div className="space-y-5">
      <section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Feedback operations</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Triage incoming feedback, manage incidents and turn user requests into product
              priorities.
            </p>
          </div>
          <Button variant="outline" onClick={() => setTick((n) => n + 1)}>
            Refresh
          </Button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {Object.entries({
            Total: data?.metrics.total ?? 0,
            Open: data?.metrics.open ?? 0,
            Urgent: data?.metrics.urgent ?? 0,
            Bugs: data?.metrics.bugs ?? 0,
            Abuse: data?.metrics.abuse ?? 0,
            Features: data?.metrics.featureRequests ?? 0,
          }).map(([label, value]) => (
            <div key={label} className="rounded-xl border border-border p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{value}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 grid gap-4 border-t border-border pt-5 md:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">Average experience rating</p>
            <p className="mt-1 text-2xl font-bold">
              {data?.insights.averageRating ?? "—"}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                / 5 · {data?.insights.ratedCount ?? 0} ratings
              </span>
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Submissions · last 30 days</p>
            <p className="mt-1 text-2xl font-bold">{data?.insights.last30Days ?? 0}</p>
            <p className="text-xs text-muted-foreground">
              {data?.insights.previous30Days ?? 0} in the previous 30 days
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Trend</p>
            <p className="mt-1 text-sm font-semibold">
              {(data?.insights.last30Days ?? 0) > (data?.insights.previous30Days ?? 0)
                ? "Feedback volume is increasing"
                : (data?.insights.last30Days ?? 0) < (data?.insights.previous30Days ?? 0)
                  ? "Feedback volume is decreasing"
                  : "Feedback volume is steady"}
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-bold">Recurring feedback categories</h3>
            <ul className="mt-2 space-y-2">
              {data?.insights.categories.map((x) => (
                <li key={x.name} className="flex justify-between gap-3 text-sm">
                  <span className="capitalize">{pretty(x.name)}</span>
                  <span className="font-semibold tabular-nums">{x.count}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold">Most reported pages / features</h3>
            <ul className="mt-2 space-y-2">
              {data?.insights.hotspots.map((x) => (
                <li key={x.name} className="flex justify-between gap-3 text-sm">
                  <span>{x.name}</span>
                  <span className="font-semibold tabular-nums">{x.count}</span>
                </li>
              ))}
            </ul>
            {data?.insights.hotspots.length === 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                No affected areas identified yet.
              </p>
            )}
          </div>
        </div>
      </section>
      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)]">
        <div className={panel}>
          <h3 className="font-bold">Submission inbox</h3>
          <Input
            className="mt-3"
            placeholder="Search subject, user, email or ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {["open", "all", "bug", "abuse", "feature", "complaint", "general"].map((v) => (
              <Button
                key={v}
                size="sm"
                variant={filter === v ? "default" : "outline"}
                onClick={() => setFilter(v)}
              >
                {pretty(v)}
              </Button>
            ))}
          </div>
          {loading && !data ? (
            <p className="py-8 text-sm text-muted-foreground">Loading feedback…</p>
          ) : null}
          {failed ? (
            <p role="alert" className="py-4 text-sm text-destructive">
              Could not load feedback records.
            </p>
          ) : null}
          <div className="mt-4 max-h-[720px] space-y-2 overflow-y-auto">
            {filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => choose(item)}
                className={`w-full rounded-xl border p-3 text-left transition hover:border-primary ${selectedId === item.id ? "border-primary bg-primary/5" : "border-border"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold">{item.subject}</span>
                  <Badge variant={item.priority === "urgent" ? "destructive" : "outline"}>
                    {item.priority}
                  </Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                  {item.message || "No message"}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                  <span>{pretty(item.category)}</span>
                  <span>·</span>
                  <span>{pretty(item.status)}</span>
                  <span>·</span>
                  <span>{item.name || item.email || "Anonymous"}</span>
                  <span>·</span>
                  <span>{formatDateTime(item.createdAt)}</span>
                </div>
              </button>
            ))}
            {data && filtered.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No submissions match this filter.
              </p>
            ) : null}
          </div>
        </div>
        <div className={panel}>
          {selected ? (
            <>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Submission detail
              </p>
              <h3 className="mt-1 text-xl font-bold">{selected.subject}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {selected.id} · {selected.email || "No email provided"} ·{" "}
                {selected.name || "Anonymous"}
              </p>
              <div className="mt-4 whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-sm">
                {selected.message || "No description provided."}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-semibold">
                  Lifecycle status
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-normal"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                  >
                    {statuses.map((v) => (
                      <option key={v} value={v}>
                        {pretty(v)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-semibold">
                  Priority
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-normal"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as typeof priority)}
                  >
                    {priorities.map((v) => (
                      <option key={v} value={v}>
                        {pretty(v)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                  Assigned administrator
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-normal"
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {data?.staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        @{s.username}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="mt-4 block space-y-1 text-xs font-semibold">
                Internal note (not visible to user)
                <Textarea
                  rows={2}
                  maxLength={2000}
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  placeholder="Context for the Puntr team…"
                />
              </label>
              <label className="mt-3 block space-y-1 text-xs font-semibold">
                Public update / response
                <Textarea
                  rows={3}
                  maxLength={1200}
                  value={publicMessage}
                  onChange={(e) => setPublicMessage(e.target.value)}
                  placeholder="Write an update the user can see…"
                />
              </label>
              <label className="mt-3 block space-y-1 text-xs font-semibold">
                Resolution summary (optional)
                <Textarea
                  rows={2}
                  maxLength={2000}
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  placeholder="How was this resolved?"
                />
              </label>
              <label className="mt-3 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={notify}
                  onChange={(e) => setNotify(e.target.checked)}
                />{" "}
                Email the user about this update (when an email is available)
              </label>
              <Button className="mt-4 w-full" disabled={busy} onClick={() => void save()}>
                {busy ? "Saving…" : "Save changes"}
              </Button>
              <div className="mt-6 border-t border-border pt-4">
                <h4 className="font-bold">Activity history</h4>
                <ol className="mt-3 space-y-3">
                  {selected.updates.map((u) => (
                    <li key={u.id} className="border-l-2 border-primary/30 pl-3">
                      <p className="text-xs font-semibold">
                        {pretty(u.eventType)} · {formatDateTime(u.createdAt)}
                      </p>
                      {u.publicMessage && <p className="mt-1 text-sm">{u.publicMessage}</p>}
                      {u.internalNote && (
                        <p className="mt-1 text-xs text-muted-foreground">Internal note recorded</p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </>
          ) : (
            <div className="py-16 text-center">
              <p className="font-semibold">Select a submission</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Review its details and manage the feedback lifecycle here.
              </p>
            </div>
          )}
        </div>
      </section>
      <section className={panel}>
        <h3 className="text-lg font-bold">Product feedback roadmap</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Feature suggestions are automatically added here for prioritisation. These are internal
          planning states, not a promise of delivery.
        </p>
        <div className="mt-4 space-y-3">
          {data?.roadmap.map((item) => (
            <div key={item.id} className="rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                </div>
                <Badge variant="outline">{pretty(item.status)}</Badge>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-semibold">
                  Roadmap stage
                  <select
                    className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm font-normal"
                    value={item.status}
                    onChange={(e) =>
                      void saveRoadmap(item.id, {
                        status: e.target.value as
                          "under_review" | "planned" | "in_progress" | "shipped" | "declined",
                      })
                    }
                  >
                    {["under_review", "planned", "in_progress", "shipped", "declined"].map((v) => (
                      <option key={v} value={v}>
                        {pretty(v)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold">
                  Priority
                  <select
                    className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm font-normal"
                    value={item.priority}
                    onChange={(e) =>
                      void saveRoadmap(item.id, {
                        priority: e.target.value as typeof item.priority,
                      })
                    }
                  >
                    {priorities.map((v) => (
                      <option key={v} value={v}>
                        {pretty(v)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold">
                  Impact (1–5)
                  <select
                    className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm font-normal"
                    value={item.impactScore}
                    onChange={(e) =>
                      void saveRoadmap(item.id, { impactScore: Number(e.target.value) })
                    }
                  >
                    {[1, 2, 3, 4, 5].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {item.publicUpdate && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Latest public update: {item.publicUpdate}
                </p>
              )}
            </div>
          ))}
          {data && data.roadmap.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No feature suggestions have been submitted yet.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
