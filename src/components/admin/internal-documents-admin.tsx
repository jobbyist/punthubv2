import { useState } from "react";
import { toast } from "sonner";

import { StoredFilesList } from "@/components/admin/stored-files-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  DOCUMENT_FOLDERS,
  documentMime,
  safeDocumentName,
  zipEntries,
} from "@/lib/internal-documents";
import { adminDeleteInternalDocument } from "@/lib/responsible-play.functions";

const BUCKET = "puntr-internal-documents";
const MAX = 20 * 1024 * 1024;

export function AdminInternalDocumentsTab() {
  const [tick, setTick] = useState(0);
  const [target, setTarget] = useState<string>("reports");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  async function uploadOne(file: File, folder: string = target) {
    const type = documentMime(file.name);
    if (!type) return `${file.name}: this file type is not accepted.`;
    if (file.size > MAX) return `${file.name}: larger than 20 MB.`;
    const name = safeDocumentName(file.name);
    // Storage reads the type from the file itself, so set it on the file.
    const body = new File([file], name, { type });
    const store = supabase.storage.from(BUCKET);
    let { error } = await store.upload(`${folder}/${name}`, body, { upsert: false });
    if (error && /exists|duplicate/i.test(error.message)) {
      ({ error } = await store.upload(`${folder}/${Date.now()}_${name}`, body, { upsert: false }));
    }
    return error ? `${file.name}: ${error.message}` : null;
  }

  async function upload(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    let done = 0;
    for (const file of files) {
      const problem = await uploadOne(file);
      if (problem) toast.error(`Upload failed. ${problem}`);
      else done += 1;
    }
    setBusy(false);
    if (done) toast.success(done === 1 ? "Document uploaded." : `${done} documents uploaded.`);
    setTick((x) => x + 1);
  }

  /** Unpacks a ZIP in the browser and files each document by its top folder name. */
  async function importZip(file: File) {
    setBusy(true);
    let done = 0;
    try {
      if (file.size > MAX * 3) throw new Error("The ZIP is larger than 60 MB.");
      const { unzipSync } = await import("fflate");
      for (const entry of zipEntries(unzipSync(new Uint8Array(await file.arrayBuffer())), target)) {
        const problem = await uploadOne(
          new File([entry.bytes as BlobPart], entry.name),
          entry.folder,
        );
        if (problem) toast.error(`Upload failed. ${problem}`);
        else done += 1;
      }
      toast.success(`${done} documents filed from the ZIP.`);
    } catch (e) {
      toast.error(`The ZIP could not be read. ${e instanceof Error ? e.message : ""}`);
    }
    setBusy(false);
    setTick((x) => x + 1);
  }

  async function remove(path: string) {
    if (!window.confirm("Permanently delete this internal document?")) return;
    const result = await adminDeleteInternalDocument({ data: { name: path } });
    if (!result.ok) return toast.error(result.message);
    setTick((x) => x + 1);
    toast.success("Document deleted.");
  }

  const select = "block h-10 border border-input bg-background px-3 text-sm";

  return (
    <div className="space-y-5">
      <section className="card-surface p-5">
        <h3 className="text-xl font-bold">Internal documents</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Private storage for company documents, visible to admins only. A download link is made
          when you press Download and expires after five minutes. PDF, Office, image, text, CSV,
          JSON and ZIP files up to 20 MB.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-sm">
            Upload to folder
            <select
              className={`mt-1 ${select}`}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            >
              {DOCUMENT_FOLDERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <input
            type="file"
            multiple
            data-testid="internal-document-upload"
            aria-label="Choose internal documents to upload"
            disabled={busy}
            className="block max-w-full text-sm file:mr-3 file:border-0 file:bg-primary file:px-3 file:py-2 file:font-semibold file:text-primary-foreground"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              void upload(files);
            }}
          />
          <label className="text-sm">
            Or import a ZIP and file everything by folder
            <input
              type="file"
              accept=".zip,application/zip"
              data-testid="internal-document-zip"
              disabled={busy}
              className="mt-1 block max-w-full text-sm file:mr-3 file:border-0 file:bg-primary file:px-3 file:py-2 file:font-semibold file:text-primary-foreground"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void importZip(file);
              }}
            />
          </label>
          {busy && <p className="text-sm">Uploading…</p>}
        </div>
      </section>
      <section className="card-surface p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            className="max-w-xs"
            placeholder="Search file names"
            aria-label="Search file names"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="Filter by folder"
            className={select}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All folders</option>
            {DOCUMENT_FOLDERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <Button size="sm" variant="outline" onClick={() => setTick((x) => x + 1)}>
            Refresh
          </Button>
        </div>
        <StoredFilesList
          library="internal"
          folders={DOCUMENT_FOLDERS.filter((f) => filter === "all" || f.id === filter)}
          query={query}
          tick={tick}
          empty={<p className="mt-3 text-sm text-muted-foreground">No documents found.</p>}
          actions={(file) => (
            <Button size="sm" variant="destructive" onClick={() => void remove(file.path)}>
              Delete
            </Button>
          )}
        />
      </section>
    </div>
  );
}
