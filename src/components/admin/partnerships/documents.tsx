import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DOCUMENT_FOLDERS, documentMime, safeDocumentName } from "@/lib/internal-documents";
import { listStoredFiles } from "@/lib/stored-files";
import {
  Badge,
  BUCKET,
  db,
  Field,
  field,
  label,
  panel,
  type Doc,
  type PartnerData,
} from "./shared";

export const DOC_TYPES = [
  "audience_report",
  "media_kit",
  "rate_card",
  "inventory",
  "affiliate_agreement",
  "proposal",
  "licence",
  "signed_contract",
  "campaign_report",
  "invoice",
];
const MAX_BYTES = 20 * 1024 * 1024;

export function Documents({ store }: { store: PartnerData }) {
  const { data, run } = store;
  const [partner, setPartner] = useState("all");
  const [type, setType] = useState("all");
  const [visibility, setVisibility] = useState("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [internal, setInternal] = useState<{ path: string; size: number | null }[]>([]);
  const [history, setHistory] = useState<string | null>(null);

  /** The library's file names, read once and only when someone opens the list to link one. */
  const asked = useRef(false);
  function loadInternal() {
    if (asked.current) return;
    asked.current = true;
    listStoredFiles(
      "internal",
      DOCUMENT_FOLDERS.map((f) => f.id),
      { perPage: 500 },
    )
      .then((page) => setInternal(page.files))
      .catch(() => {
        asked.current = false;
        toast.error("Could not load the Internal Docs files. Try again in a minute.");
      });
  }

  const name = (id: string | null) =>
    id ? (data.partners.find((p) => p.id === id)?.name ?? "Unknown") : "All operators";

  /** Newest version of each document, with its history. */
  const groups = new Map<string, Doc[]>();
  for (const d of [...data.documents].sort((a, b) => b.version - a.version))
    groups.set(d.group_id, [...(groups.get(d.group_id) ?? []), d]);
  const rows = [...groups.values()].filter(
    ([d]) =>
      d &&
      (partner === "all" || (partner === "general" ? !d.partner_id : d.partner_id === partner)) &&
      (type === "all" || d.doc_type === type) &&
      (visibility === "all" || d.visibility === visibility) &&
      `${d.title} ${d.file_name}`.toLowerCase().includes(query.toLowerCase()),
  );

  async function store_(
    file: File,
    meta: Omit<Doc, "id" | "created_at" | "storage_path" | "file_name" | "file_size">,
  ) {
    const mime = documentMime(file.name);
    if (!mime) return void toast.error("That file type is not accepted.");
    if (file.size > MAX_BYTES) return void toast.error("Files must be 20 MB or smaller.");
    setBusy(true);
    const path = `partnerships/${meta.partner_id ?? "general"}/${meta.group_id}/v${meta.version}-${safeDocumentName(file.name)}`;
    const up = await db.storage
      .from(BUCKET)
      .upload(path, file, { contentType: mime, upsert: false });
    if (up.error) {
      setBusy(false);
      return void toast.error(up.error.message);
    }
    const ok = await run(
      db
        .from("partnership_documents")
        .insert({ ...meta, storage_path: path, file_name: file.name, file_size: file.size }),
      "Document saved",
    );
    if (!ok) await db.storage.from(BUCKET).remove([path]);
    setBusy(false);
    return ok;
  }

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const meta = {
      group_id: crypto.randomUUID(),
      version: 1,
      partner_id: String(f.get("partner") || "") || null,
      doc_type: String(f.get("type")),
      title: String(f.get("title")).trim(),
      visibility: String(f.get("visibility")) as Doc["visibility"],
    };
    const file = f.get("file") as File;
    const existing = String(f.get("existing") || "");
    if (file?.size) {
      if (await store_(file, meta)) form.reset();
    } else if (existing) {
      const found = internal.find((i) => i.path === existing);
      if (
        await run(
          db.from("partnership_documents").insert({
            ...meta,
            storage_path: existing,
            file_name: existing.split("/").pop(),
            file_size: found?.size ?? null,
          }),
          "Document linked",
        )
      )
        form.reset();
    } else toast.error("Choose a file or an Internal Docs file.");
  }

  async function open(d: Doc) {
    const { data: signed, error } = await db.storage
      .from(BUCKET)
      .createSignedUrl(d.storage_path, 60, { download: d.file_name });
    if (error || !signed) return void toast.error(error?.message ?? "Could not open the file.");
    if (d.partner_id)
      void db.rpc("log_partner_action", {
        p_action: "document_download",
        p_partner: d.partner_id,
        p_detail: { document: d.id },
      });
    window.location.assign(signed.signedUrl);
  }

  const options = (values: string[]) =>
    values.map((v) => (
      <option key={v} value={v}>
        {label(v)}
      </option>
    ));
  const partnerOptions = data.partners.map((p) => (
    <option key={p.id} value={p.id}>
      {p.name}
    </option>
  ));
  return (
    <div className="space-y-4">
      <section className={panel}>
        <h3 className="font-semibold">Add a document</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Files stay private. “External-facing” means suitable to send to the operator; nothing is
          shared automatically. Never mark internal pricing limits or negotiation notes external.
        </p>
        <form
          onSubmit={(e) => void add(e)}
          className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Field label="Title">
            <Input name="title" required minLength={3} maxLength={160} />
          </Field>
          <Field label="Type">
            <select name="type" className={field}>
              {options(DOC_TYPES)}
            </select>
          </Field>
          <Field label="Operator">
            <select name="partner" className={field}>
              <option value="">All operators (general)</option>
              {partnerOptions}
            </select>
          </Field>
          <Field label="Audience">
            <select name="visibility" className={field}>
              <option value="internal">Internal only</option>
              <option value="external">External-facing</option>
            </select>
          </Field>
          <Field label="Upload a file">
            <Input name="file" type="file" />
          </Field>
          <Field label="Or link an Internal Docs file">
            <select name="existing" className={field} onFocus={loadInternal}>
              <option value="">None</option>
              {internal.map((i) => (
                <option key={i.path} value={i.path}>
                  {i.path}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save document"}
            </Button>
          </div>
        </form>
      </section>
      <section className={panel}>
        <div className="grid gap-2 sm:grid-cols-4">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documents"
            aria-label="Search documents"
          />
          <select
            aria-label="Operator"
            value={partner}
            onChange={(e) => setPartner(e.target.value)}
            className={field}
          >
            <option value="all">Every operator</option>
            <option value="general">General only</option>
            {partnerOptions}
          </select>
          <select
            aria-label="Type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={field}
          >
            <option value="all">Every type</option>
            {options(DOC_TYPES)}
          </select>
          <select
            aria-label="Audience"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
            className={field}
          >
            <option value="all">Internal and external</option>
            <option value="internal">Internal only</option>
            <option value="external">External-facing</option>
          </select>
        </div>
        <ul className="mt-3 divide-y divide-border">
          {rows.map((versions) => {
            const d = versions[0] as Doc;
            return (
              <li key={d.group_id} className="py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{d.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {name(d.partner_id)} · {label(d.doc_type)} · v{d.version} ·{" "}
                      {d.created_at.slice(0, 10)} · {d.file_name}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={d.visibility === "external" ? "good" : "warn"}>
                      {d.visibility === "external" ? "External" : "Internal"}
                    </Badge>
                    <Button size="sm" variant="outline" onClick={() => void open(d)}>
                      Download
                    </Button>
                    <label className="inline-flex h-8 cursor-pointer items-center border border-border px-3 text-xs font-medium hover:bg-muted">
                      New version
                      <input
                        type="file"
                        className="sr-only"
                        disabled={busy}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file)
                            void store_(file, {
                              group_id: d.group_id,
                              version: d.version + 1,
                              partner_id: d.partner_id,
                              doc_type: d.doc_type,
                              title: d.title,
                              visibility: d.visibility,
                            });
                        }}
                      />
                    </label>
                    {versions.length > 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setHistory(history === d.group_id ? null : d.group_id)}
                      >
                        History
                      </Button>
                    )}
                  </div>
                </div>
                {history === d.group_id && (
                  <ul className="mt-2 space-y-1 border-l-2 border-border pl-3 text-xs">
                    {versions.slice(1).map((v) => (
                      <li key={v.id}>
                        <button type="button" className="underline" onClick={() => void open(v)}>
                          v{v.version}, {v.created_at.slice(0, 10)}, {v.file_name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
          {!rows.length && (
            <li className="py-3 text-sm text-muted-foreground">No documents yet.</li>
          )}
        </ul>
      </section>
    </div>
  );
}
