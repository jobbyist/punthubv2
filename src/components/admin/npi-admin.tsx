import { Link } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { NpiWaitlistCard } from "@/components/admin/npi-waitlist-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/format";
import {
  NPI_ISSUE_COLUMNS,
  NPI_STATUSES,
  isIssueLive,
  issueContentError,
  npiIssuePath,
  type NpiIssueRow,
  type NpiStatus,
} from "@/lib/npi-issue";

/**
 * Admin > NO PUNT INTENDED (owner, 19 Dec 2026): every volume, past and future, in one place. An issue goes live when
 * its status is Published and its release time has passed, so setting a future time schedules it. Row level security
 * limits every read and write here to admins; readers only ever see live issues.
 */
const db = supabase as unknown as SupabaseClient;
const panel = "card-surface p-5";
const select =
  "h-9 border border-input bg-background px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
const STATUS_LABEL: Record<NpiStatus, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};
const PDF_MAX = 20 * 1024 * 1024;

type Stats = { reactions: number; comments: number; downloads: number; alerts: number };
type CommentRow = {
  id: string;
  issue_id: string;
  body: string;
  status: string;
  created_at: string;
  author_id: string;
};
type DownloadRow = { email: string; alerts_opt_in: boolean; created_at: string };

/** "2026-12-24T12:00" in SAST for a datetime-local input, and back. South Africa has no daylight saving. */
function toSast(iso: string): string {
  const d = new Date(Date.parse(iso) + 2 * 3_600_000);
  return d.toISOString().slice(0, 16);
}
function fromSast(local: string): string | null {
  const ms = Date.parse(`${local}:00+02:00`);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/** One CSV cell: quoted when needed, and a leading formula character is neutralised for spreadsheets. */
function csvField(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function nextFridayNoon(): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 10, 0, 0));
  while (d.getUTCDay() !== 5 || d.getTime() <= now.getTime()) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
}

function stateLabel(row: NpiIssueRow): { text: string; tone: string } {
  if (row.status === "draft") return { text: "Draft", tone: "border-border text-muted-foreground" };
  if (row.status === "archived")
    return { text: "Archived", tone: "border-border text-muted-foreground" };
  return isIssueLive(row)
    ? { text: "Live", tone: "border-primary bg-primary/10 text-primary" }
    : {
        text: `Scheduled · ${formatDateTime(row.published_at)}`,
        tone: "border-amber-500/50 bg-amber-500/10 text-amber-700",
      };
}

const TEMPLATE = (volume: number) => ({
  subtitle: "One sentence on what this volume explains.",
  pillar: "Betting literacy",
  byline: "The Puntr editors",
  cover: `/npi/vol-${volume}-cover.png`,
  coverAlt: `NO PUNT INTENDED. Vol. ${volume} magazine cover. 18+.`,
  shareImage: `/npi/vol-${volume}-share.png`,
  seoTitle: `Vol. ${volume} | NO PUNT INTENDED.`,
  seoDescription:
    "A short description for search results, 70 to 160 characters, with 18+ at the end. 18+.",
  editorNote: ["Opening note from the editors."],
  sections: [
    {
      id: "section-one",
      kicker: "01 · Kicker",
      title: "Section title",
      blocks: [{ type: "p", text: "Section text." }],
    },
  ],
  quiz: [],
  glossary: [],
  next: { volume: volume + 1, title: "Next volume title", body: "One line on the next volume." },
});

export function NpiAdminTab() {
  const [rows, setRows] = useState<NpiIssueRow[]>([]);
  const [stats, setStats] = useState<Record<string, Stats>>({});
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await db
      .from("npi_issues")
      .select(NPI_ISSUE_COLUMNS)
      .order("volume", { ascending: false });
    if (error) {
      toast.error(`Couldn't load issues: ${error.message}`);
      setLoading(false);
      return;
    }
    const list = (data ?? []) as NpiIssueRow[];
    setRows(list);
    const ids = list.map((r) => r.id);
    const next: Record<string, Stats> = Object.fromEntries(
      ids.map((id) => [id, { reactions: 0, comments: 0, downloads: 0, alerts: 0 }]),
    );
    if (ids.length) {
      const [r, c, d] = await Promise.all([
        db
          .from("social_reactions")
          .select("target_id")
          .eq("target_type", "npi_issue")
          .in("target_id", ids),
        db.from("npi_comments").select("issue_id").eq("status", "published").in("issue_id", ids),
        db.from("npi_downloads").select("issue_id, alerts_opt_in").in("issue_id", ids),
      ]);
      for (const x of (r.data ?? []) as { target_id: string }[])
        if (next[x.target_id]) next[x.target_id]!.reactions++;
      for (const x of (c.data ?? []) as { issue_id: string }[])
        if (next[x.issue_id]) next[x.issue_id]!.comments++;
      for (const x of (d.data ?? []) as { issue_id: string; alerts_opt_in: boolean }[]) {
        const s = next[x.issue_id];
        if (!s) continue;
        s.downloads++;
        if (x.alerts_opt_in) s.alerts++;
      }
    }
    setStats(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createIssue() {
    if (creating) return;
    setCreating(true);
    const volume = (rows[0]?.volume ?? 0) + 1;
    const { data, error } = await db
      .from("npi_issues")
      .insert({
        volume,
        slug: `vol-${volume}-draft`,
        title: `Volume ${volume}`,
        status: "draft",
        published_at: nextFridayNoon(),
        content: TEMPLATE(volume),
      })
      .select("id")
      .single();
    setCreating(false);
    if (error) toast.error(error.message);
    else {
      toast.success(`Vol. ${volume} created as a draft.`);
      await load();
      setSelected((data as { id: string }).id);
    }
  }

  const current = rows.find((r) => r.id === selected) ?? null;
  const totals = useMemo(
    () =>
      Object.values(stats).reduce(
        (a, s) => ({
          downloads: a.downloads + s.downloads,
          alerts: a.alerts + s.alerts,
          comments: a.comments + s.comments,
        }),
        { downloads: 0, alerts: 0, comments: 0 },
      ),
    [stats],
  );

  return (
    <div className="space-y-5">
      <section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg">NO PUNT INTENDED.</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Every volume, past and future. A Published volume goes live at its release time
              (SAST), so a future time schedules it. Live volumes show on /no-punt-intended and in
              the promo cards on the homepage and Discover for signed-in members.
            </p>
            <p className="mt-2 text-sm tnum">
              {rows.length} volumes · {totals.downloads} PDF downloads · {totals.alerts} want
              new-volume emails · {totals.comments} comments
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link to="/no-punt-intended">Open the magazine</Link>
            </Button>
            <Button disabled={creating} onClick={() => void createIssue()}>
              New volume
            </Button>
          </div>
        </div>
        {loading ? (
          <div className="mt-4 h-24 animate-pulse bg-muted" />
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Vol.</th>
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Release (SAST)</th>
                  <th className="py-2 pr-3">PDF</th>
                  <th className="py-2 pr-3">Audio</th>
                  <th className="py-2 pr-3 text-right">Reactions</th>
                  <th className="py-2 pr-3 text-right">Comments</th>
                  <th className="py-2 pr-3 text-right">Downloads</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const s = stats[r.id];
                  const label = stateLabel(r);
                  return (
                    <tr
                      key={r.id}
                      className={`border-t border-border ${selected === r.id ? "bg-muted/50" : ""}`}
                    >
                      <td className="py-2 pr-3 font-bold tnum">{r.volume}</td>
                      <td className="py-2 pr-3 font-semibold">{r.title}</td>
                      <td className="py-2 pr-3">
                        <span
                          className={`inline-block border px-2 py-0.5 text-xs font-semibold ${label.tone}`}
                        >
                          {label.text}
                        </span>
                      </td>
                      <td className="py-2 pr-3 tnum">{formatDateTime(r.published_at)}</td>
                      <td className="py-2 pr-3">{r.pdf_path ? "Yes" : "No"}</td>
                      <td className="py-2 pr-3">{r.audio_url ? "Narrated" : "Device voice"}</td>
                      <td className="py-2 pr-3 text-right tnum">{s?.reactions ?? 0}</td>
                      <td className="py-2 pr-3 text-right tnum">{s?.comments ?? 0}</td>
                      <td className="py-2 pr-3 text-right tnum">
                        {s?.downloads ?? 0}
                        {s?.alerts ? (
                          <span className="text-muted-foreground"> ({s.alerts} alerts)</span>
                        ) : null}
                      </td>
                      <td className="py-2 text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" asChild>
                            <a href={npiIssuePath(r.slug)} target="_blank" rel="noreferrer">
                              {isIssueLive(r) ? "View" : "Preview"}
                            </a>
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setSelected(r.id === selected ? null : r.id)}
                          >
                            {r.id === selected ? "Close" : "Manage"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-6 text-center text-muted-foreground">
                      No volumes yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {current && <IssueEditor key={current.id} row={current} onSaved={load} />}
      {current && <CommentsPanel issueId={current.id} />}
      {current && <AnalyticsPanel slug={current.slug} volume={current.volume} />}
      {current && <DownloadsPanel issueId={current.id} volume={current.volume} />}
      <SubscribersPanel />
      <NpiWaitlistCard />
    </div>
  );
}

function IssueEditor({ row, onSaved }: { row: NpiIssueRow; onSaved: () => Promise<void> }) {
  const live = isIssueLive(row);
  const [title, setTitle] = useState(row.title);
  const [slug, setSlug] = useState(row.slug);
  const [status, setStatus] = useState<NpiStatus>(row.status);
  const [when, setWhen] = useState(toSast(row.published_at));
  const [audio, setAudio] = useState(row.audio_url ?? "");
  const [json, setJson] = useState(() => JSON.stringify(row.content, null, 2));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const parsed = useMemo(() => {
    try {
      const value: unknown = JSON.parse(json);
      return { value, error: issueContentError(value) };
    } catch (e) {
      return { value: null, error: `JSON: ${(e as Error).message}` };
    }
  }, [json]);

  async function save(patch?: Partial<{ status: NpiStatus; published_at: string }>) {
    if (parsed.error) {
      toast.error(parsed.error);
      return;
    }
    const at = patch?.published_at ?? fromSast(when);
    if (!at) {
      toast.error("Choose a release date and time.");
      return;
    }
    if (!/^[a-z0-9-]{3,80}$/.test(slug)) {
      toast.error("The link name may only use lower-case letters, numbers and dashes.");
      return;
    }
    setBusy(true);
    const { error } = await db
      .from("npi_issues")
      .update({
        title: title.trim(),
        // A live issue keeps its link: search engines and shares already point to it.
        slug: live ? row.slug : slug,
        status: patch?.status ?? status,
        published_at: at,
        audio_url: audio.trim() || null,
        content: parsed.value,
      })
      .eq("id", row.id);
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Saved.");
      await onSaved();
    }
  }

  async function uploadPdf(file: File) {
    if (file.type !== "application/pdf" || file.size > PDF_MAX) {
      toast.error("Choose a PDF of 20 MB or less.");
      return;
    }
    setUploading(true);
    const path = `${row.slug}.pdf`;
    const up = await supabase.storage
      .from("npi")
      .upload(path, file, { upsert: true, contentType: "application/pdf" });
    if (up.error) {
      toast.error(up.error.message);
      setUploading(false);
      return;
    }
    const { error } = await db.from("npi_issues").update({ pdf_path: path }).eq("id", row.id);
    setUploading(false);
    if (error) toast.error(error.message);
    else {
      toast.success("PDF uploaded.");
      await onSaved();
    }
  }

  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg">
          Vol. {row.volume}: {row.title}
        </h3>
        <div className="flex flex-wrap gap-2">
          {!live && (
            <Button
              variant="outline"
              disabled={busy || Boolean(parsed.error)}
              onClick={() =>
                void save({ status: "published", published_at: new Date().toISOString() })
              }
            >
              Publish now
            </Button>
          )}
          {row.status === "published" && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void save({ status: "draft" })}
            >
              {live ? "Unpublish" : "Cancel schedule"}
            </Button>
          )}
          <Button disabled={busy || Boolean(parsed.error)} onClick={() => void save()}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm">
          <span className="font-semibold">Title</span>
          <Input className="mt-1" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Link name</span>
          <Input
            className="mt-1"
            value={slug}
            disabled={live}
            onChange={(e) => setSlug(e.target.value)}
          />
          <span className="mt-1 block text-xs text-muted-foreground">
            {live ? "Locked: this issue is live." : `puntr.co.za${npiIssuePath(slug)}`}
          </span>
        </label>
        <label className="text-sm">
          <span className="font-semibold">Status</span>
          <select
            className={`${select} mt-1 w-full`}
            value={status}
            onChange={(e) => setStatus(e.target.value as NpiStatus)}
          >
            {NPI_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-muted-foreground">
            Published goes live at the release time below. Draft and Archived are hidden from
            readers.
          </span>
        </label>
        <label className="text-sm">
          <span className="font-semibold">Release (SAST)</span>
          <Input
            className="mt-1"
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
        </label>
        <label className="text-sm md:col-span-2">
          <span className="font-semibold">Narrated audio (MP3)</span>
          <Input
            className="mt-1"
            placeholder="/npi/vol-1-odds-decoded.mp3 or a Supabase storage URL"
            value={audio}
            onChange={(e) => setAudio(e.target.value)}
          />
          <span className="mt-1 block text-xs text-muted-foreground">
            Leave empty and "Listen to this" reads the issue aloud with the reader's own device
            voice.
          </span>
        </label>
        <div className="text-sm md:col-span-2">
          <span className="font-semibold">PDF</span>
          <p className="mt-1 text-xs text-muted-foreground">
            {row.pdf_path
              ? `Stored privately as ${row.pdf_path}. Readers get it through the email form.`
              : "No PDF yet: the download form stays hidden."}
          </p>
          <input
            type="file"
            accept="application/pdf"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void uploadPdf(f);
              e.target.value = "";
            }}
            className="mt-2 text-sm"
          />
        </div>
      </div>
      <label className="mt-4 block text-sm">
        <span className="font-semibold">Content (JSON)</span>
        <span className="mt-1 block text-xs text-muted-foreground">
          Editor's note, sections, quiz, glossary and the next-volume teaser. Text may use **bold**
          and [links](/path) to Puntr pages. Every section needs an image (rule of 19 Dec 2026).
        </span>
        <Textarea
          className="mt-2 min-h-[420px] font-mono text-xs"
          value={json}
          spellCheck={false}
          onChange={(e) => setJson(e.target.value)}
        />
      </label>
      <p
        role="status"
        className={`mt-2 text-sm ${parsed.error ? "text-destructive" : "text-primary"}`}
      >
        {parsed.error ?? "Content checks pass."}
      </p>
    </section>
  );
}

function CommentsPanel({ issueId }: { issueId: string }) {
  const [rows, setRows] = useState<CommentRow[]>([]);
  const load = useCallback(async () => {
    const { data } = await db
      .from("npi_comments")
      .select("id, issue_id, body, status, created_at, author_id")
      .eq("issue_id", issueId)
      .order("created_at", { ascending: false })
      .limit(200);
    setRows((data ?? []) as CommentRow[]);
  }, [issueId]);
  useEffect(() => {
    void load();
  }, [load]);

  async function setStatus(id: string, status: "published" | "hidden" | "removed") {
    const { error } = await db.from("npi_comments").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else await load();
  }

  return (
    <section className={panel}>
      <h3 className="text-lg">Comments</h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">No comments on this volume.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground tnum">
                  {formatDateTime(c.created_at)} · {c.status}
                </p>
                <p className="mt-1 whitespace-pre-line text-sm">{c.body}</p>
              </div>
              <div className="flex gap-2">
                {c.status !== "published" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void setStatus(c.id, "published")}
                  >
                    Restore
                  </Button>
                )}
                {c.status === "published" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void setStatus(c.id, "hidden")}
                  >
                    Hide
                  </Button>
                )}
                {c.status !== "removed" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void setStatus(c.id, "removed")}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DownloadsPanel({ issueId, volume }: { issueId: string; volume: number }) {
  const [rows, setRows] = useState<DownloadRow[]>([]);
  useEffect(() => {
    void db
      .from("npi_downloads")
      .select("email, alerts_opt_in, created_at")
      .eq("issue_id", issueId)
      .order("created_at", { ascending: false })
      .limit(5000)
      .then(({ data }) => setRows((data ?? []) as DownloadRow[]));
  }, [issueId]);
  const alerts = rows.filter((r) => r.alerts_opt_in);

  function exportCsv() {
    const csv = [
      "email,alerts_opt_in,created_at",
      ...rows.map((r) => `${csvField(r.email)},${r.alerts_opt_in},${r.created_at}`),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `npi-vol-${volume}-downloads.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg">PDF downloads</h3>
          <p className="mt-1 text-sm text-muted-foreground tnum">
            {rows.length} downloads · {alerts.length} asked for new-volume emails. Only email the
            people who asked, and only about new volumes.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={alerts.length === 0}
            onClick={() =>
              void navigator.clipboard.writeText(alerts.map((r) => r.email).join("\n"))
            }
          >
            Copy alert emails
          </Button>
          <Button size="sm" variant="outline" disabled={rows.length === 0} onClick={exportCsv}>
            Export CSV
          </Button>
        </div>
      </div>
    </section>
  );
}

type EventRow = { event: string; visitor: string; properties: Record<string, unknown> | null };

const FUNNEL: { event: string; label: string; step?: number }[] = [
  { event: "npi_issue_viewed", label: "Views" },
  { event: "npi_read_progress", label: "Read half", step: 50 },
  { event: "npi_read_progress", label: "Read to the end", step: 100 },
  { event: "npi_listen_started", label: "Started listening" },
  { event: "npi_listen_finished", label: "Listened to the end" },
  { event: "npi_pdf_downloaded", label: "PDF downloads" },
  { event: "npi_quiz_revealed", label: "Quiz answers opened" },
  { event: "npi_feature_clicked", label: "Feature card clicks" },
  { event: "npi_subscribed", label: "Email sign-ups" },
  { event: "npi_shared", label: "Shares" },
  { event: "npi_reacted", label: "Reactions" },
  { event: "npi_comment_posted", label: "Comments" },
];

/**
 * Reading analytics for one issue, from the consented first-party event log (campaign_events). Counts are events and
 * distinct visitors; only readers who allowed analytics are counted, so treat them as a floor.
 */
function AnalyticsPanel({ slug, volume }: { slug: string; volume: number }) {
  const [rows, setRows] = useState<EventRow[] | null>(null);
  useEffect(() => {
    let live = true;
    setRows(null);
    void db
      .from("campaign_events")
      .select("event, visitor, properties")
      .like("event", "npi_%")
      .eq("properties->>slug", slug)
      .limit(20000)
      .then(({ data }) => {
        if (live) setRows((data ?? []) as EventRow[]);
      });
    return () => {
      live = false;
    };
  }, [slug]);

  const stats = useMemo(() => {
    const out = FUNNEL.map((f) => {
      const hits = (rows ?? []).filter(
        (r) =>
          r.event === f.event &&
          (f.step === undefined || Number(r.properties?.["step"]) === f.step),
      );
      return { ...f, events: hits.length, people: new Set(hits.map((h) => h.visitor)).size };
    });
    const features = new Map<string, number>();
    const sections = new Map<string, number>();
    for (const r of rows ?? []) {
      if (r.event === "npi_feature_clicked") {
        const k = String(r.properties?.["feature"] ?? "?");
        features.set(k, (features.get(k) ?? 0) + 1);
      }
      if (r.event === "npi_section_viewed") {
        const k = String(r.properties?.["source"] ?? "?");
        sections.set(k, (sections.get(k) ?? 0) + 1);
      }
    }
    const times = (rows ?? [])
      .filter((r) => r.event === "npi_read_time")
      .map((r) => Number(r.properties?.["duration_ms"]) || 0)
      .sort((a, b) => a - b);
    const median = times.length ? (times[Math.floor(times.length / 2)] ?? 0) : 0;
    return { out, features, sections, median };
  }, [rows]);

  return (
    <section className={panel}>
      <h3 className="text-lg">Vol. {volume} analytics</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        From readers who allowed analytics, so these are a floor, not a total. People are distinct
        devices.
      </p>
      {rows === null ? (
        <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
      ) : (
        <>
          <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {stats.out.map((f) => (
              <div key={f.label} className="border border-border p-3">
                <p className="text-xs text-muted-foreground">{f.label}</p>
                <p className="mt-1 text-xl font-bold tnum">{f.people}</p>
                <p className="text-xs text-muted-foreground tnum">{f.events} events</p>
              </div>
            ))}
            <div className="border border-border p-3">
              <p className="text-xs text-muted-foreground">Median time on the issue</p>
              <p className="mt-1 text-xl font-bold tnum">
                {stats.median ? `${Math.round(stats.median / 60000)} min` : "–"}
              </p>
            </div>
          </div>
          {stats.sections.size > 0 && (
            <p className="mt-4 text-sm tnum">
              <span className="font-semibold">Sections seen:</span>{" "}
              {[...stats.sections].map(([k, n]) => `${k} ${n}`).join(" · ")}
            </p>
          )}
          {stats.features.size > 0 && (
            <p className="mt-2 text-sm tnum">
              <span className="font-semibold">Feature clicks:</span>{" "}
              {[...stats.features].map(([k, n]) => `${k} ${n}`).join(" · ")}
            </p>
          )}
        </>
      )}
    </section>
  );
}

type SubscriberRow = {
  email: string;
  weekly: boolean;
  marketing: boolean;
  source: string;
  first_slug: string | null;
  created_at: string;
};

/** The NO PUNT INTENDED. email list: weekly new-volume emails and, separately, Puntr news and offers. */
function SubscribersPanel() {
  const [rows, setRows] = useState<SubscriberRow[]>([]);
  const [unsub, setUnsub] = useState<Set<string>>(new Set());
  useEffect(() => {
    void Promise.all([
      db
        .from("npi_subscribers")
        .select("email, weekly, marketing, source, first_slug, created_at")
        .order("created_at", { ascending: false })
        .limit(10000),
      db.from("waitlist_unsubscribes").select("email").limit(20000),
    ]).then(([a, b]) => {
      setRows((a.data ?? []) as SubscriberRow[]);
      setUnsub(new Set(((b.data ?? []) as { email: string }[]).map((r) => r.email)));
    });
  }, []);
  const active = rows.filter((r) => !unsub.has(r.email));
  const weekly = active.filter((r) => r.weekly).length;
  const marketing = active.filter((r) => r.marketing).length;

  function exportCsv() {
    const csv = [
      "email,weekly,marketing,source,first_issue,created_at",
      ...active.map(
        (r) =>
          `${csvField(r.email)},${r.weekly},${r.marketing},${r.source},${r.first_slug ?? ""},${r.created_at}`,
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "npi-email-list.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg">Email list</h3>
          <p className="mt-1 text-sm text-muted-foreground tnum">
            {active.length} addresses · {weekly} want each new volume · {marketing} also want Puntr
            news and offers. Unsubscribed addresses are left out. Members who turn on Puntr emails
            from an issue are in Admin &gt; Emails with the other members.
          </p>
        </div>
        <Button size="sm" variant="outline" disabled={active.length === 0} onClick={exportCsv}>
          Export CSV
        </Button>
      </div>
    </section>
  );
}
